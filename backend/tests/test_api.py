"""Chạy: MODEL_PATH=<file .pt bất kỳ> pytest (không có model thì tự bỏ qua)."""
import os
import subprocess
import time

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app import config, main

pytestmark = pytest.mark.skipif(not config.MODEL_PATH.is_file(), reason="chưa có model")


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    d = tmp_path_factory.mktemp("data")
    config.DATA_DIR, config.IMAGES_DIR, config.JOBS_DIR, config.DB_PATH = d, d / "images", d / "jobs", d / "history.db"
    config.API_KEY = ""
    with TestClient(main.app) as c:
        yield c


@pytest.fixture
def photo():
    """TEST_IMAGE nên là ảnh mà model nhận ra được vật thể, để kiểm cả phần lưu ảnh kết quả."""
    path = os.getenv("TEST_IMAGE")
    img = cv2.imread(path) if path else np.random.default_rng(0).integers(0, 255, (481, 641, 3), np.uint8)
    return cv2.imencode(".jpg", img)[1].tobytes()


def test_image_history_roundtrip(client, photo):
    r = client.post("/predict?annotated=true", files={"file": ("=la.jpg", photo)}).json()
    assert r["image_b64"].startswith("data:image/jpeg")
    item = client.get(f"/history/{r['id']}").json()
    assert item["detections"] == r["detections"]
    assert item["has_image"] == bool(r["detections"])
    if r["detections"]:
        img = client.get(f"/history/{r['id']}/image")
        assert img.status_code == 200 and img.headers["content-type"] == "image/jpeg"
    assert client.get("/stats").json()["records"] == 1
    assert "'=la.jpg" in client.get("/export.csv").text
    assert client.delete(f"/history/{r['id']}").json() == {"deleted": r["id"]}
    assert client.get(f"/history/{r['id']}").status_code == 404
    assert not list(config.IMAGES_DIR.iterdir())


def test_old_colab_image_path(client, photo):
    h = main.app.state.history
    rid = h.add("image", "cu.jpg", [], {})
    (config.IMAGES_DIR / f"{rid}.jpg").write_bytes(photo)
    h.set_image(rid, f"/content/drive/MyDrive/rice_pest_detection/backend_data/images/{rid}.jpg")
    assert client.get(f"/history/{rid}/image").content == photo


def test_bad_image(client):
    assert client.post("/predict", files={"file": ("x.jpg", b"khong phai anh")}).status_code == 400
    assert client.post("/predict", files={"file": ("x.jpg", b"")}).status_code == 400


def wait_job(client, name, data):
    job = client.post("/predict_video?skip=5", files={"file": (name, data)}).json()["job_id"]
    for _ in range(240):
        s = client.get(f"/job/{job}").json()
        if s["status"] != "processing":
            return job, s
        time.sleep(0.5)
    raise AssertionError("quá lâu")


def test_video_odd_size(client, tmp_path):
    path = tmp_path / "v.mp4"
    w = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"mp4v"), 10, (321, 241))
    for i in range(12):
        w.write(np.full((241, 321, 3), i * 20, np.uint8))
    w.release()
    job, s = wait_job(client, "v.mp4", path.read_bytes())
    assert s["status"] == "done", s
    assert [f["frame"] for f in s["frames"]] == [0, 5, 10]
    out = config.JOBS_DIR / f"{job}.mp4"
    codec = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name", "-of", "csv=p=0", str(out)],
                           capture_output=True, text=True).stdout.strip()
    assert codec == "h264"
    assert client.get(f"/job/{job}/video").status_code == 200
    assert [p.name for p in config.JOBS_DIR.iterdir()] == [out.name]


def test_video_corrupt(client):
    assert wait_job(client, "x.mp4", b"hong")[1]["status"] == "error"


def test_websocket(client, photo):
    with client.websocket_connect("/ws") as ws:
        ws.send_bytes(b"hong")
        assert ws.receive_json()["detections"] == []
        ws.send_bytes(photo)
        assert ws.receive_json()["width"] > 0


def test_api_key(client, monkeypatch):
    monkeypatch.setattr(config, "API_KEY", "bi-mat")
    assert client.get("/health").status_code == 200
    assert client.get("/history").status_code == 401
    assert client.get("/history?key=sai").status_code == 401
    assert client.get("/history?key=bi-mat").status_code == 200
    assert client.get("/history", headers={"x-api-key": "bi-mat"}).status_code == 200
    with pytest.raises(Exception), client.websocket_connect("/ws"):
        pass
