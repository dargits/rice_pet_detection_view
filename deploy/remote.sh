#!/usr/bin/env bash
# Chạy trên máy chủ, do deploy.sh gọi.
set -euo pipefail
site=${1:-}

if ! command -v docker >/dev/null; then
  if ! command -v apt-get >/dev/null; then
    echo "Script chỉ tự cài Docker trên Ubuntu/Debian. Hãy cài Docker và plugin compose trước." >&2
    exit 1
  fi
  echo "==> Cài Docker"
  curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
  sudo sh /tmp/get-docker.sh
fi

# Máy ít RAM dễ bị giết tiến trình lúc build hoặc suy luận
if [ -z "$(swapon --show 2>/dev/null)" ] && [ ! -e /swapfile ]; then
  echo "==> Tạo 2GB swap"
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile >/dev/null
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

[ -f .env ] || cp .env.example .env
chmod 600 .env
current=$(sed -n 's/^SITE_ADDRESS=//p' .env)
if [ -z "$site" ]; then
  case $current in
    "" | *.sslip.io) site=$(curl -fsS https://checkip.amazonaws.com | tr . -).sslip.io ;; # IP có thể đã đổi
    *) site=$current ;;
  esac
fi
sed -i '/^SITE_ADDRESS=/d' .env
echo "SITE_ADDRESS=$site" >>.env

sudo docker compose build
sudo docker compose up -d --remove-orphans
sudo docker image prune -f >/dev/null

echo "==> Chờ https://$site"
for _ in $(seq 60); do
  if curl -fsS -m 5 "https://$site/api/health" 2>/dev/null; then
    printf '\n\nXong: https://%s\n' "$site"
    grep -q '^API_KEY=.' .env || echo "Lưu ý: API_KEY đang trống, ai vào web cũng xóa được lịch sử (sửa trong ~/ricepest/.env)."
    exit 0
  fi
  sleep 3
done
echo "Chưa truy cập được. Kiểm tra Security Group đã mở cổng 80 và 443, rồi xem log bên dưới." >&2
sudo docker compose ps
sudo docker compose logs --tail 40
exit 1
