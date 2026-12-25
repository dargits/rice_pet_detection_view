"""RicePest AI - FastAPI backend (tách từ notebooks/backend_colab.ipynb)."""
import base64
import csv
import hmac
import io
import json
import logging
import time
import uuid
from collections import Counter
from contextlib import asynccontextmanager

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException, Query, Request, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from starlette.concurrency import run_in_threadpool

from . import config
from .db import History, to_dict
from .detector import Detector, count_of
from .pests import PEST_INFO
from .video import VideoJobs

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger("ricepest")

T0 = time.time()
OPEN_PATHS = {"/", "/health", "/docs", "/openapi.json"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    for d in (config.IMAGES_DIR, config.JOBS_DIR):
        d.mkdir(parents=True, exist_ok=True)
    app.state.detector = Detector(config.MODEL_PATH, config.IMGSZ)
    app.state.history = History(config.DB_PATH, config.IMAGES_DIR)
    app.state.jobs = VideoJobs(app.state.detector, app.state.history, config.JOBS_DIR, config.JOB_TTL_HOURS)
    log.info("Sẵn sàng: %s trên %s, %d lớp", config.MODEL_PATH.name, app.state.detector.device,
             len(app.state.detector.names))
    if not config.API_KEY:
        log.warning("API_KEY đang trống: ai vào được trang cũng xem và xóa được lịch sử")
    yield
    app.state.jobs.close()
    app.state.history.close()


app = FastAPI(title="RicePest AI", lifespan=lifespan)


def key_ok(key):
    return not config.API_KEY or hmac.compare_digest((key or "").encode(), config.API_KEY.encode())


@app.middleware("http")
async def guard_and_log(request: Request, call_next):
    t = time.time()
    path = request.scope["path"].removeprefix(request.scope.get("root_path", "")) or "/"
    if request.method != "OPTIONS" and path not in OPEN_PATHS:
        if not key_ok(request.headers.get("x-api-key") or request.query_params.get("key")):
            return JSONResponse({"detail": "Invalid API key"}, status_code=401)
    resp = await call_next(request)
    if path != "/health":
        log.info("%s %s -> %s (%.0fms)", request.method, path, resp.status_code, (time.time() - t) * 1000)
    return resp


# Thêm sau cùng để CORS bọc ngoài, kể cả với phản hồi 401
if config.CORS_ORIGINS:
    app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])


def decode(data):
    return cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR) if data else None


@app.get("/")
def root(request: Request):
    base = request.scope.get("root_path", "")
    return {"service": "rice-pest-yolo11", "docs": f"{base}/docs", "health": f"{base}/health"}


@app.get("/health")
def health():
    det = app.state.detector
    return {"status": "ok", "device": det.device, "classes": det.names, "uptime_s": int(time.time() - T0),
            "auth_required": bool(config.API_KEY)}


@app.get("/pests")
def pests():
    out = []
    for i, name in app.state.detector.names.items():
        info = PEST_INFO.get(name, {})
        out.append({"cls_id": i, "cls": name, "name": info.get("name", name),
                    "description": info.get("description", ""), "prevention": info.get("prevention", "")})
    return out


# ----- Ảnh -----
def _predict_image(data, filename, conf, annotated, save):
    img = decode(data)
    if img is None:
        raise HTTPException(400, "Không đọc được ảnh")
    t = time.time()
    res, plot = app.state.detector.infer(img, conf, plot=save or annotated)
    res["counts"] = count_of(res["detections"])
    res["ms"] = int((time.time() - t) * 1000)
    jpg = cv2.imencode(".jpg", plot)[1].tobytes() if annotated or (save and res["detections"]) else None
    if save:
        history = app.state.history
        rid = history.add("image", filename, res["detections"], res["counts"],
                          {"conf": conf, "size": [res["width"], res["height"]]})
        if res["detections"]:
            (config.IMAGES_DIR / f"{rid}.jpg").write_bytes(jpg)
            history.set_image(rid, f"{rid}.jpg")
        res["id"] = rid
    if annotated:
        res["image_b64"] = "data:image/jpeg;base64," + base64.b64encode(jpg).decode()
    return res


@app.post("/predict")
async def predict(file: UploadFile, conf: float = Query(config.CONF, ge=0, le=1), annotated: bool = False,
                  save: bool = True):
    if (file.size or 0) > config.MAX_IMAGE_MB * 1024 * 1024:
        raise HTTPException(413, f"Ảnh tối đa {config.MAX_IMAGE_MB}MB")
    return await run_in_threadpool(_predict_image, await file.read(), file.filename, conf, annotated, save)


# ----- Video -----
@app.post("/predict_video")
async def predict_video(file: UploadFile, conf: float = Query(config.CONF, ge=0, le=1),
                        skip: int = Query(3, ge=1, le=100)):
    if (file.size or 0) > config.MAX_VIDEO_MB * 1024 * 1024:
        raise HTTPException(413, f"Video tối đa {config.MAX_VIDEO_MB}MB")
    job_id, path = app.state.jobs.new_input()
    with open(path, "wb") as f:
        while chunk := await file.read(1024 * 1024):
            await run_in_threadpool(f.write, chunk)
    app.state.jobs.submit(job_id, path, conf, skip, file.filename)
    return {"job_id": job_id}


def _job(job_id):
    job = app.state.jobs.jobs.get(job_id)
    if not job:
        raise HTTPException(404, "Không có job")
    return job


@app.get("/job/{job_id}")
def job_status(job_id: str):
    return {k: v for k, v in _job(job_id).items() if k != "created"}


@app.get("/job/{job_id}/video")
def job_video(job_id: str):
    if _job(job_id)["status"] != "done":
        raise HTTPException(404, "Chưa xong")
    return FileResponse(config.JOBS_DIR / f"{job_id}.mp4", media_type="video/mp4")


# ----- Webcam -----
@app.websocket("/ws")
async def ws_stream(ws: WebSocket):
    if not key_ok(ws.query_params.get("key")):
        await ws.close(code=1008)
        return
    await ws.accept()
    cid, n, start, session = uuid.uuid4().hex[:6], 0, time.time(), Counter()
    log.info("webcam %s kết nối", cid)
    try:
        while True:
            img = decode(await ws.receive_bytes())
            if img is None:
                # Client chờ phản hồi rồi mới gửi khung tiếp theo, nên luôn phải trả lời
                await ws.send_json({"width": 0, "height": 0, "detections": [], "ms": 0})
                continue
            t = time.time()
            res, _ = await run_in_threadpool(app.state.detector.infer, img, config.CONF)
            res["ms"] = int((time.time() - t) * 1000)
            session.update(d["cls"] for d in res["detections"])
            n += 1
            await ws.send_json(res)
    except WebSocketDisconnect:
        pass
    except Exception:
        log.exception("webcam %s lỗi", cid)
    finally:
        if n:
            rid = app.state.history.add("stream", f"webcam_{cid}", [], dict(session),
                                        {"frames": n, "duration_s": round(time.time() - start, 1)})
            log.info("webcam %s ngắt sau %d khung -> #%s", cid, n, rid)


# ----- Lịch sử -----
def _row(rid):
    row = app.state.history.get(rid)
    if not row:
        raise HTTPException(404, "Không có bản ghi")
    return row


@app.get("/history")
def history_list(limit: int = Query(20, ge=1, le=500), offset: int = Query(0, ge=0), source: str = ""):
    return app.state.history.list(limit, offset, source)


@app.get("/history/{rid}")
def history_detail(rid: int):
    return to_dict(_row(rid), detail=True)


@app.get("/history/{rid}/image")
def history_image(rid: int):
    path = app.state.history.image_path(_row(rid))
    if not path:
        raise HTTPException(404, "Không có ảnh")
    return FileResponse(path, media_type="image/jpeg")


@app.delete("/history/{rid}")
def history_delete(rid: int):
    app.state.history.delete(_row(rid))
    return {"deleted": rid}


@app.get("/stats")
def stats():
    return app.state.history.stats()


def _csv_safe(v):
    # Tên file do người dùng đặt: chặn Excel hiểu nhầm thành công thức
    return "'" + v if isinstance(v, str) and v[:1] in ("=", "+", "-", "@") else v


@app.get("/export.csv")
def export_csv():
    names = list(app.state.detector.names.values())
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["id", "time", "source", "filename", "total", *names])
    for r in app.state.history.rows():
        c = json.loads(r["counts"])
        w.writerow([r["id"], r["ts"], r["source"], _csv_safe(r["filename"]), r["total"], *(c.get(n, 0) for n in names)])
    return Response("\ufeff" + buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": "attachment; filename=history.csv"})
