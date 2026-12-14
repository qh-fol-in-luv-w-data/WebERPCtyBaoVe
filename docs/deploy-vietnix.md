# Hướng dẫn triển khai WebERP Bảo vệ lên VPS Vietnix

## 1. Cấu hình khuyến nghị trên Vietnix
- **Gói VPS:** `VPS SSD 2` (2 vCPU / 4 GB RAM / 40 GB SSD) hoặc `VPS SSD 4` (4 vCPU / 8 GB RAM / 50 GB SSD).
- **Hệ điều hành:** Ubuntu 24.04 LTS (64-bit).
- **Tên miền:** Trỏ bản ghi `A` của tên miền (vd `erp.tencongty.vn`) về IP tĩnh của VPS.
- **Mở cổng tường lửa:** `22` (SSH), `80` (HTTP redirect), `443` (HTTPS).

---

## 2. Chuẩn bị VPS lần đầu (SSH quyền root/sudo)

```bash
# 1) Tạo 2 GB Swap dự phòng
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# 2) Cài Docker Engine & Docker Compose plugin
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
```

---

## 3. Cấu hình & Khởi chạy

```bash
git clone https://github.com/qh-fol-in-luv-w-data/WebERPCtyBaoVe.git
cd WebERPCtyBaoVe
cp .env.example .env
```

Mở `.env` điền các giá trị thực tế:
- `DOMAIN`: tên miền đã trỏ IP về VPS.
- `POSTGRES_PASSWORD`: mật khẩu PostgreSQL mạnh.
- `SESSION_SECRET`: sinh bằng `openssl rand -hex 32`.
- `SEED_DEMO=0` (chạy thật, dữ liệu sạch) hoặc `SEED_DEMO=1` (bật bản demo dữ liệu giả cho khách thử).
- `BOOTSTRAP_ADMIN_PASSWORD`: đổi mật khẩu tài khoản `admin` ban đầu.
- *(Tùy chọn)* điền `S3_*` (Backblaze B2 / Cloudflare R2) và `SMTP_*` (Amazon SES / SMTP doanh nghiệp).

Khởi chạy toàn bộ hệ thống:

```bash
docker compose up -d --build
```

Caddy sẽ tự động xin chứng chỉ SSL Let's Encrypt cho `DOMAIN` chỉ trong vài giây.

---

## 4. Kiểm tra, Sao lưu & Cập nhật

- Kiểm tra sức khỏe dịch vụ: `curl -fsS https://erp.tencongty.vn/api/health`
- Xem log: `docker compose logs -f web`
- Backup DB thủ công bất kỳ lúc nào:
  `docker compose exec backup /usr/local/bin/backup-db.sh`
- Tự động backup chạy mỗi đêm lúc **02:00** và giữ 14 bản gần nhất trong volume `backups`.
- Khôi phục DB:
  `docker compose exec -T postgres sh -c 'gunzip -c /duong/dan/file.sql.gz | psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'`
- Cập nhật code mới:
  `git pull && docker compose up -d --build web`
