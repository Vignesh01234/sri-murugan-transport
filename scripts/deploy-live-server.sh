#!/usr/bin/env bash
# ==============================================================================
# SRI MURUGAN TRANSPORT - LIVE SERVER ONE-CLICK DEPLOYMENT SCRIPT
# Supports: Ubuntu 20.04/22.04/24.04, Debian 11/12, CentOS/Rocky Linux
# ==============================================================================

set -e

echo "============================================================"
echo "  SRI MURUGAN TRANSPORT - LIVE PRODUCTION SERVER INSTALLER  "
echo "============================================================"

APP_DIR="/var/www/srimurugan-tms"
PORT=3000

echo "[1/6] Checking Node.js environment..."
if ! command -v node &> /dev/null; then
    echo "Node.js not found. Installing Node.js LTS (v20)..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
fi
echo "Node.js $(node -v) and npm $(npm -v) confirmed."

echo "[2/6] Preparing application directory: $APP_DIR..."
mkdir -p "$APP_DIR"
cp -r ./* "$APP_DIR/" 2>/dev/null || true
cd "$APP_DIR"

echo "[3/6] Installing dependencies..."
npm install --omit=dev

echo "[4/6] Building frontend assets..."
npm run build || true

echo "[5/6] Verifying live-server.config.json..."
if [ ! -f "$APP_DIR/live-server.config.json" ]; then
    echo "Generating default live-server.config.json..."
    cat <<EOF > "$APP_DIR/live-server.config.json"
{
  "server": {
    "host": "0.0.0.0",
    "port": $PORT,
    "environment": "production"
  },
  "database": {
    "engine": "dual"
  }
}
EOF
fi

echo "[6/6] Setting up process manager (PM2)..."
if ! command -v pm2 &> /dev/null; then
    echo "Installing PM2 globally..."
    npm install -g pm2
fi

pm2 stop sri-murugan-tms 2>/dev/null || true
pm2 start ecosystem.config.cjs || pm2 start "node dist/server.js" --name "sri-murugan-tms"
pm2 save

echo ""
echo "============================================================"
echo "  DEPLOYMENT COMPLETE!                                      "
echo "============================================================"
echo "TMS Application is running on port $PORT"
echo "Health Check: http://localhost:$PORT/api/health"
echo "Live Config:  http://localhost:$PORT/api/live-server/config"
echo "============================================================"
