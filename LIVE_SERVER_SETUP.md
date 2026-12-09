# Sri Murugan Transport - Live Server Setup Guide

This guide describes how to run and configure the application on a live cloud server, VPS, or dedicated machine.

---

## 1. Quick Start via PM2 (Recommended)

1. **Clone or upload the project folder** to your live server (e.g., `/var/www/srimurugan-tms`).
2. **Install Node.js 18+ or 20+ LTS**.
3. **Install dependencies**:
   ```bash
   npm install
   ```
4. **Build the production assets**:
   ```bash
   npm run build
   ```
5. **Start with PM2**:
   ```bash
   pm2 start ecosystem.config.cjs
   pm2 save
   pm2 startup
   ```

---

## 2. Configuration (`live-server.config.json`)

The server reads from `live-server.config.json` at startup. You can customize:
- `server.port`: Default `3000` (or pass `PORT=8080`).
- `server.host`: `0.0.0.0` allows connections from all external interfaces.
- `database.engine`: `"mysql"` (connects directly to MySQL 8.0 / MariaDB via `mysql2`, with credentials supplied via `.env` environment variables `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`).
- `liveServer.publicUrl`: Your live domain or public IP (e.g., `https://tms.srimurugantransport.com`).
- `liveServer.autoSaveIntervalMinutes`: Interval for scheduled background state backups.

---

## 3. Docker & Docker Compose Deployment

To deploy in an isolated container with an integrated MySQL database:

```bash
docker compose up -d
```

Check health:
```bash
curl http://localhost:3000/api/health
```

---

## 4. Reverse Proxy with Nginx (Port 80 / 443 SSL)

Copy `nginx.conf` to `/etc/nginx/sites-available/srimurugan-tms`:

```bash
sudo cp nginx.conf /etc/nginx/sites-available/srimurugan-tms
sudo ln -s /etc/nginx/sites-available/srimurugan-tms /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

For free HTTPS with Let's Encrypt Certbot:
```bash
sudo certbot --nginx -d your-domain.com
```

---

## 5. Live Server Monitoring Endpoints

- **Live Server Status & Health**: `GET /api/health`
- **Active JSON Config**: `GET /api/live-server/config`
- **Download JSON Config**: `GET /api/download/live-server-config`
- **Download Full Deployment Bundle**: `GET /api/download/live-server-deploy-pack`
