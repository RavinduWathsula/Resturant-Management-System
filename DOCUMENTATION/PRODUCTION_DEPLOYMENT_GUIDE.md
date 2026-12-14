# RestroCore RMS — Production Deployment & Operations Guide

> **CRITICAL PRE-LAUNCH RULE:** Never deploy to a live restaurant without (1) passing staging verification against a staging MySQL database and (2) completing and verifying a full MySQL backup.

---

## 1. Server & Software Prerequisites
- **Node.js:** v20 LTS or v24+
- **MySQL:** 8.0+ (dedicated production database & least-privilege user)
- **Process Manager:** PM2 (`npm install -g pm2`)
- **Reverse Proxy & TLS:** Nginx + Let's Encrypt (`certbot`) for HTTPS + WebSocket (`WSS`)

---

## 2. Production MySQL Database Setup
Create a dedicated database and least-privilege user (never use `root` in production):

```sql
CREATE DATABASE rms_production CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'rms_app_user'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_STRONG_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON rms_production.* TO 'rms_app_user'@'127.0.0.1';
FLUSH PRIVILEGES;
```

---

## 3. Environment Configuration
1. **Backend:** Copy `backend/.env.example` to `backend/.env` and set:
   - `NODE_ENV=production`
   - `DATABASE_URL` pointing to `rms_production`
   - Unique 64-char random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`:
     ```bash
     node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
     ```
   - Exact HTTPS `CORS_ORIGIN` (e.g. `https://rms.yourrestaurant.lk` — wildcards are rejected in production).
2. **Frontend:** Copy `frontend/.env.example` to `frontend/.env.production` and set `VITE_API_URL` and `VITE_SOCKET_URL` to your HTTPS domain.

---

## 4. Installation, Migrations & Production Baseline Seed
```bash
# 1. Install backend production dependencies
cd backend
npm ci --omit=dev

# 2. Apply all 12 Prisma SQL migrations (never use migrate dev in production)
npx prisma migrate deploy
npx prisma generate

# 3. Seed ONLY production baseline (branches, 11 roles, permissions, 10 expense categories, tax defaults)
# DO NOT run seed:demo in production!
npm run seed:prod
```

---

## 5. Production Frontend Build
```bash
cd frontend
npm ci
npm run build
```
This outputs a code-split, sourcemap-free production bundle to `frontend/dist/`.

---

## 6. Starting Backend with PM2 & HTTPS Nginx
1. Start the backend API + Socket.IO server:
   ```bash
   pm2 start deploy/ecosystem.config.cjs --env production
   pm2 save
   pm2 startup
   ```
2. Install [deploy/nginx-rms.conf](../deploy/nginx-rms.conf) into `/etc/nginx/sites-available/rms.conf`, enable TLS with Certbot (`certbot --nginx -d rms.yourrestaurant.lk`), and reload Nginx.
3. Verify the live health endpoint:
   ```bash
   curl -fsS https://rms.yourrestaurant.lk/api/v1/health
   ```

---

## 7. Initial Production User Account Setup
After `npm run seed:prod`:
1. Sign in as `owner@rms.local` (or `superadmin@rms.local`) and **immediately change the initial password** via **My Profile → Change Password**.
2. Go to **Settings** to upload your restaurant logo, confirm LKR/VAT/Service Charge rates, receipt header/footer, and kitchen stations.
3. Go to **Staff Management** to create real employee accounts with their assigned roles (Waiter, Cashier, Head Chef, Kitchen Staff, Inventory Manager, Accountant, HR Manager, Receptionist).

---

## 8. Automated Database Backups, Retention & Restore
- **Linux Cron (Daily at 02:00 Asia/Colombo):**
  ```cron
  0 2 * * * MYSQL_USER=rms_backup MYSQL_PWD='***' MYSQL_DB=rms_production /opt/restrocore-rms/deploy/scripts/backup-mysql.sh >> /var/log/rms-backup.log 2>&1
  ```
- **Windows Task Scheduler:** Schedule `deploy/scripts/backup-mysql.ps1` daily at 02:00 with `MYSQL_USER`, `MYSQL_PWD`, and `MYSQL_DB` set in a restricted service account.
- **Retention & Offsite Storage:** Scripts retain 30 days locally (`chmod 600`) and generate `.sha256` checksums. Sync the backup directory nightly to encrypted off-site storage (e.g., S3/GCS with versioning).
- **Restore & Monthly Drill:**
  ```bash
  MYSQL_USER=rms_app_user MYSQL_PWD='***' MYSQL_DB=rms_production \
    ./deploy/scripts/restore-mysql.sh /var/backups/restrocore-rms/rms_production-YYYYMMDDTHHMMSSZ.sql.gz
  ```

---

## 9. Logging, Monitoring & Troubleshooting
- **Structured Logs:** Application logs emit JSON (`backend/src/utils/logger.js`) with automatic password/token redaction; production errors persist to `backend/logs/error.log` and PM2 logs.
- **Health Monitoring:** Poll `GET /api/v1/health` every 60 seconds; alert if HTTP status ≠ `200` or `database: "connected"` is absent.
- **Common Issues:**
  - *Backend exits on startup in production:* Verify `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` are ≥ 32 chars without placeholder text, and `CORS_ORIGIN` has no `*`.
  - *Socket.IO disconnects behind Nginx:* Confirm `Upgrade` and `Connection "upgrade"` headers are set on `location /socket.io/`.
  - *Refresh cookie not persisted:* Confirm site is served over HTTPS and `TRUST_PROXY=1` is set in `backend/.env`.
