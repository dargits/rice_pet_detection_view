#!/usr/bin/env bash
# Đưa repo này lên một máy EC2 Ubuntu/Debian rồi build và chạy bằng Docker Compose.
#
#   ./deploy/deploy.sh ubuntu@<IP> -i khoa.pem
#   SITE_ADDRESS=ricepest.example.com ./deploy/deploy.sh ubuntu@<IP> -i khoa.pem
#
# Chạy lại lệnh này mỗi khi cập nhật code. Dữ liệu và .env trên máy chủ được giữ nguyên.
set -euo pipefail

if [ $# -lt 1 ]; then
  sed -n '2,8p' "$0"
  exit 1
fi
host=$1
shift
cd "$(dirname "$0")/.."

if [ ! -f models/best.pt ]; then
  echo "Thiếu models/best.pt. Tải từ Drive: rice_pest_detection/runs_report/yolo11s/weights/best.pt" >&2
  exit 1
fi
site=${SITE_ADDRESS:-}
if [[ ! $site =~ ^[A-Za-z0-9.-]*$ ]]; then
  echo "SITE_ADDRESS chỉ gồm tên miền, không có https:// hay dấu /" >&2
  exit 1
fi

echo "==> Chép code và model lên $host"
COPYFILE_DISABLE=1 tar czf - --exclude=node_modules --exclude=dist --exclude=__pycache__ --exclude=.pytest_cache \
  backend frontend deploy models docker-compose.yml .env.example |
  ssh "$@" "$host" 'mkdir -p ~/ricepest && cd ~/ricepest && rm -rf backend frontend deploy && tar xzf - --no-same-owner'

echo "==> Cài đặt và chạy trên máy chủ (lần đầu mất vài phút)"
ssh "$@" "$host" "cd ~/ricepest && bash deploy/remote.sh '$site'"
