FROM python:3.13-slim-bookworm

# ffmpeg: mã hóa H.264; libgl1 + libglib2.0-0: opencv-python cần
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg libgl1 libglib2.0-0 \
 && rm -rf /var/lib/apt/lists/*

ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_ROOT_USER_ACTION=ignore YOLO_CONFIG_DIR=/tmp YOLO_AUTOINSTALL=false
WORKDIR /srv

# Bản CPU. Máy có GPU: build với --build-arg TORCH_INDEX=https://download.pytorch.org/whl/<cuXXX>
ARG TORCH_INDEX=https://download.pytorch.org/whl/cpu
RUN pip install torch==2.16.0 torchvision==0.29.2 --index-url ${TORCH_INDEX}
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY app ./app
RUN useradd --system --uid 10001 app && mkdir /data && chown app /data
USER app
ENV MODEL_PATH=/models/best.pt DATA_DIR=/data
VOLUME /data
EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=90s --retries=3 \
  CMD python -c "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/health', timeout=4)"

# Một worker: model, trạng thái job video và SQLite nằm trong một tiến trình
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
