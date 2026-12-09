import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { getMySqlConfig, isMySqlConnected } from './mysqlEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');
export const LIVE_SERVER_CONFIG_FILE = path.join(DATA_DIR, 'live-server.config.json');
export const ROOT_LIVE_SERVER_CONFIG_FILE = path.resolve(__dirname, '../live-server.config.json');

export const DEFAULT_LIVE_SERVER_CONFIG = {
  server: {
    host: process.env.HOST || '0.0.0.0',
    port: Number(process.env.PORT) || 3000,
    environment: process.env.NODE_ENV || 'production',
    corsOrigins: ['*'],
    trustProxy: true,
    bodyLimit: '25mb'
  },
  database: {
    engine: 'mysql',
    mirrorJson: 'data/transport_data.json',
    mysql: {
      enabled: true,
      host: process.env.MYSQL_HOST || '127.0.0.1',
      port: Number(process.env.MYSQL_PORT) || 3306,
      user: process.env.MYSQL_USER || 'root',
      database: process.env.MYSQL_DATABASE || 'sri_murugan_tms',
      autoSync: process.env.MYSQL_AUTO_SYNC !== 'false'
    }
  },
  liveServer: {
    companyName: 'SRI MURUGAN TRANSPORT',
    publicUrl: process.env.APP_URL || 'http://localhost:3000',
    allowRemoteAccess: true,
    enableHealthCheck: true,
    autoSaveIntervalMinutes: 60,
    apiRateLimitPerMin: 1200
  }
};

/**
 * Loads the active live-server.config.json or returns default MySQL configuration.
 */
export function getLiveServerConfig() {
  const possiblePaths = [LIVE_SERVER_CONFIG_FILE, ROOT_LIVE_SERVER_CONFIG_FILE];
  for (const p of possiblePaths) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf-8');
        const parsed = JSON.parse(raw);
        const mysqlParsed = { ...(parsed.database?.mysql || {}) };
        delete mysqlParsed.password; // Never store or expose DB password in public JSON config
        return {
          ...DEFAULT_LIVE_SERVER_CONFIG,
          ...parsed,
          server: { ...DEFAULT_LIVE_SERVER_CONFIG.server, ...(parsed.server || {}) },
          database: {
            engine: 'mysql',
            mirrorJson: parsed.database?.mirrorJson || DEFAULT_LIVE_SERVER_CONFIG.database.mirrorJson,
            mysql: { ...DEFAULT_LIVE_SERVER_CONFIG.database.mysql, ...mysqlParsed }
          },
          liveServer: { ...DEFAULT_LIVE_SERVER_CONFIG.liveServer, ...(parsed.liveServer || {}) }
        };
      }
    } catch (err) {
      console.error(`Error reading ${p}:`, err);
    }
  }
  saveLiveServerConfig(DEFAULT_LIVE_SERVER_CONFIG);
  return { ...DEFAULT_LIVE_SERVER_CONFIG };
}

/**
 * Saves live-server.config.json to data/ and workspace root (without persisting DB passwords).
 */
export function saveLiveServerConfig(cfg) {
  const current = getLiveServerConfig();
  const incomingMysql = { ...(cfg.database?.mysql || {}) };
  delete incomingMysql.password;
  const merged = {
    ...current,
    ...cfg,
    server: { ...current.server, ...(cfg.server || {}) },
    database: {
      engine: 'mysql',
      mirrorJson: cfg.database?.mirrorJson || current.database.mirrorJson,
      mysql: { ...current.database.mysql, ...incomingMysql }
    },
    liveServer: { ...current.liveServer, ...(cfg.liveServer || {}) }
  };
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const jsonStr = JSON.stringify(merged, null, 2);
  fs.writeFileSync(LIVE_SERVER_CONFIG_FILE, jsonStr, 'utf-8');
  try {
    fs.writeFileSync(ROOT_LIVE_SERVER_CONFIG_FILE, jsonStr, 'utf-8');
  } catch { }
  return merged;
}

/**
 * Health check data for live server monitoring.
 */
export function getLiveServerHealth(port = 3000) {
  const memory = process.memoryUsage();
  const uptimeSeconds = Math.floor(process.uptime());
  const config = getLiveServerConfig();
  const mysqlCfg = getMySqlConfig();

  return {
    status: 'healthy',
    appName: 'Sri Murugan Transport - TMS',
    environment: config.server.environment,
    port: Number(process.env.PORT) || config.server.port || port,
    uptimeSeconds,
    uptimeFormatted: formatUptime(uptimeSeconds),
    nodeVersion: process.version,
    platform: `${os.type()} ${os.release()} (${os.arch()})`,
    cpuCount: os.cpus().length,
    freeMemoryMb: Math.round(os.freemem() / (1024 * 1024)),
    totalMemoryMb: Math.round(os.totalmem() / (1024 * 1024)),
    processMemoryMb: {
      rss: Math.round(memory.rss / (1024 * 1024)),
      heapUsed: Math.round(memory.heapUsed / (1024 * 1024)),
      heapTotal: Math.round(memory.heapTotal / (1024 * 1024))
    },
    databaseStatus: {
      engine: 'mysql',
      mysql: {
        connected: isMySqlConnected(),
        host: mysqlCfg.host,
        port: mysqlCfg.port,
        database: mysqlCfg.database,
        autoSync: Boolean(mysqlCfg.autoSync)
      },
      jsonMirror: {
        file: 'data/transport_data.json',
        exists: fs.existsSync(path.join(DATA_DIR, 'transport_data.json'))
      }
    },
    timestamp: new Date().toISOString()
  };
}

function formatUptime(sec) {
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m ${seconds}s`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}
