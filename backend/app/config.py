"""Cấu hình đọc từ biến môi trường (xem .env.example ở thư mục gốc)."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

MODEL_PATH = Path(os.getenv("MODEL_PATH") or ROOT / "models" / "best.pt")
DATA_DIR = Path(os.getenv("DATA_DIR") or ROOT / "data")
IMAGES_DIR = DATA_DIR / "images"
JOBS_DIR = DATA_DIR / "jobs"
DB_PATH = DATA_DIR / "history.db"

API_KEY = os.getenv("API_KEY", "").strip()
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]

CONF = float(os.getenv("CONF", "0.4"))
IMGSZ = int(os.getenv("IMGSZ", "640"))
MAX_IMAGE_MB = int(os.getenv("MAX_IMAGE_MB", "20"))
MAX_VIDEO_MB = int(os.getenv("MAX_VIDEO_MB", "300"))
JOB_TTL_HOURS = float(os.getenv("JOB_TTL_HOURS", "24"))
