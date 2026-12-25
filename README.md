# RicePest AI

Nhận diện 10 loài côn trùng hại lúa bằng YOLO11s: web React, API FastAPI, đóng gói bằng Docker.

```
frontend/    React + Vite. Image chạy Caddy: phục vụ web, HTTPS, chuyển /api sang backend
backend/     FastAPI + YOLO + SQLite (tách từ notebook Colab)
notebooks/   train.ipynb, backend_colab.ipynb (bản chạy trên Colab)
models/      đặt best.pt ở đây (không đưa vào git)
deploy/      script đưa lên EC2
```

Web và API chung một domain: web ở `/`, API ở `/api`, tài liệu API ở `/api/docs`.

## Chuẩn bị model

Tải `MyDrive/rice_pest_detection/runs_report/yolo11s/weights/best.pt` về, chép thành `models/best.pt`.

## Chạy ở máy

```bash
docker compose up -d --build
```

Mở http://localhost. Muốn đổi cấu hình thì chép `.env.example` thành `.env` rồi sửa.

## Đưa lên EC2

1. AWS Console → EC2 → Launch instance:
   - Ubuntu Server 24.04 LTS, 64-bit (x86)
   - `t3.medium` (4 GB RAM), ổ đĩa 30 GB gp3
   - Tạo key pair, tải file `.pem` về
   - Security Group: cổng 22 chỉ cho IP của bạn; cổng 80 và 443 cho mọi nơi
2. EC2 → Elastic IPs → Allocate, rồi Associate vào instance để IP không đổi khi tắt/bật máy.
3. Từ máy của bạn, ở thư mục gốc repo (Windows: dùng Git Bash):

   ```bash
   chmod 400 khoa.pem
   ./deploy/deploy.sh ubuntu@<IP> -i khoa.pem
   ```

   Script cài Docker, tạo swap, build, chạy và in ra link. Chưa có tên miền thì link là
   `https://<ip-nối-bằng-gạch>.sslip.io`. Cần HTTPS vì trình duyệt không cho dùng webcam qua HTTP.

   Có tên miền: trỏ bản ghi A về Elastic IP rồi chạy
   `SITE_ADDRESS=ricepest.example.com ./deploy/deploy.sh ubuntu@<IP> -i khoa.pem`

Cập nhật code: chạy lại đúng lệnh đó. Lịch sử và `.env` trên máy chủ được giữ nguyên.

EC2 tính tiền theo giờ, Elastic IP và ổ đĩa cũng tính tiền kể cả khi máy tắt. Không dùng nữa thì
Terminate instance và Release Elastic IP.

### Đặt API key

Mặc định ai có link cũng dùng được, kể cả xóa lịch sử. Để khóa lại, sửa trên máy chủ:

```bash
cd ~/ricepest && nano .env          # API_KEY=...
sudo docker compose up -d
```

Người dùng nhập key này trong mục Cài đặt của web.

### Chuyển lịch sử cũ từ Colab

Tải `MyDrive/rice_pest_detection/backend_data` về (tắt cell Colab trước khi tải), chép lên máy chủ rồi nhập.
Bước này **ghi đè** lịch sử đang có trên máy chủ:

```bash
scp -i khoa.pem -r backend_data ubuntu@<IP>:~/
# trên máy chủ
cd ~/ricepest
sudo docker compose stop backend
sudo docker compose cp ~/backend_data/. backend:/data/
sudo docker compose run --rm --no-deps -u root backend chown -R app /data
sudo docker compose start backend
```

### Xem log, sao lưu

```bash
sudo docker compose logs -f backend
sudo docker compose cp backend:/data ./backup-data
```

`docker compose down` giữ dữ liệu; `docker compose down -v` xóa luôn lịch sử.

## Phát triển

```bash
# backend (Python 3.13, cần ffmpeg)
cd backend && pip install -r requirements-dev.txt
uvicorn app.main:app --reload
pytest

# frontend
cd frontend && npm ci && npm run dev:selfhost
```

`npm run dev` / `npm run build` vẫn là chế độ Colab + Vercel như trước, xem `frontend/README.md`.
Trên Vercel phải đổi **Root Directory** thành `frontend`.
