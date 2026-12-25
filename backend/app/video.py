"""Xử lý video nền: mỗi lúc một video, xuất H.264 để trình duyệt phát được."""
import logging
import subprocess
import time
import uuid
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

import cv2

log = logging.getLogger("ricepest")


class VideoJobs:
    def __init__(self, detector, history, jobs_dir, ttl_hours):
        self.detector, self.history, self.dir = detector, history, jobs_dir
        self.ttl = ttl_hours * 3600
        self.jobs = {}
        self.pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="video")
        # Trạng thái job nằm trong RAM, nên file còn lại từ lần chạy trước không ai dùng nữa.
        for f in self.dir.glob("*.mp4"):
            f.unlink(missing_ok=True)

    def new_input(self):
        job_id = uuid.uuid4().hex[:10]
        return job_id, self.dir / f"{job_id}_in.mp4"

    def submit(self, job_id, path, conf, skip, filename):
        self.purge()
        self.jobs[job_id] = {"status": "processing", "progress": 0.0, "created": time.time()}
        self.pool.submit(self._run, job_id, path, conf, skip, filename)

    def purge(self):
        for job_id, job in list(self.jobs.items()):
            if job["status"] != "processing" and time.time() - job["created"] > self.ttl:
                (self.dir / f"{job_id}.mp4").unlink(missing_ok=True)
                del self.jobs[job_id]

    def close(self):
        self.pool.shutdown(wait=False, cancel_futures=True)

    def _run(self, job_id, path, conf, skip, filename):
        job = self.jobs[job_id]
        raw, final = self.dir / f"{job_id}_raw.mp4", self.dir / f"{job_id}.mp4"
        try:
            frames, counts, duration = self._annotate(job, path, raw, conf, skip)
            # libx264/yuv420p cần chiều rộng và cao chẵn
            r = subprocess.run(
                ["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",
                 "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(final)],
                capture_output=True, text=True)
            if r.returncode != 0:
                raise RuntimeError(f"ffmpeg: {r.stderr[-300:]}")
            rid = self.history.add("video", filename, [], counts,
                                   {"job_id": job_id, "frames": len(frames), "duration_s": duration})
            job.update(progress=1.0, frames=frames, counts=counts, history_id=rid, status="done")
            log.info("video %s xong -> #%s %s", job_id, rid, counts)
        except Exception as e:
            log.exception("video %s lỗi", job_id)
            final.unlink(missing_ok=True)
            job.update(error=str(e), status="error")
        finally:
            path.unlink(missing_ok=True)
            raw.unlink(missing_ok=True)

    def _annotate(self, job, path, raw, conf, skip):
        cap = cv2.VideoCapture(str(path))
        writer = None
        try:
            if not cap.isOpened():
                raise ValueError("Không đọc được video")
            fps = cap.get(cv2.CAP_PROP_FPS) or 25
            total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            frames, counts, i, last = [], Counter(), 0, None
            while True:
                ok, frame = cap.read()
                if not ok:
                    break
                if writer is None:
                    h, w = frame.shape[:2]
                    writer = cv2.VideoWriter(str(raw), cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
                if i % skip == 0:
                    res, last = self.detector.infer(frame, conf, plot=True)
                    frames.append({"frame": i, "time": round(i / fps, 2), "detections": res["detections"]})
                    counts.update(d["cls"] for d in res["detections"])
                writer.write(last)
                i += 1
                if total > 0:
                    job["progress"] = round(min(i / total, 0.99), 3)
            if i == 0:
                raise ValueError("Video không có khung hình nào")
            return frames, dict(counts), round(i / fps, 1)
        finally:
            cap.release()
            if writer is not None:
                writer.release()
