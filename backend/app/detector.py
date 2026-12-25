"""Nạp YOLO và chạy suy luận."""
import threading
from collections import Counter

import numpy as np
import torch
from ultralytics import YOLO


def count_of(dets):
    return dict(Counter(d["cls"] for d in dets))


class Detector:
    def __init__(self, path, imgsz):
        if not path.is_file():
            raise FileNotFoundError(f"Không thấy model {path}. Hãy chép best.pt vào thư mục models/.")
        self.imgsz = imgsz
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.lock = threading.Lock()
        self.model = YOLO(str(path))
        self.model.to(self.device)
        self.names = self.model.names
        self.infer(np.zeros((imgsz, imgsz, 3), np.uint8), 0.4)  # warm-up

    def infer(self, img, conf, plot=False):
        with self.lock:
            r = self.model.predict(img, conf=conf, imgsz=self.imgsz, verbose=False)[0]
        dets = [
            {"box": [round(v, 1) for v in b.xyxy[0].tolist()], "cls": self.names[int(b.cls)],
             "cls_id": int(b.cls), "conf": round(float(b.conf), 3)}
            for b in r.boxes
        ]
        h, w = img.shape[:2]
        return {"width": w, "height": h, "detections": dets}, (r.plot() if plot else None)
