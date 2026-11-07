import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');
export const LIVE_SERVER_CONFIG_FILE = path.join(DATA_DIR, 'live-server.config.json');
export const ROOT_LIVE_SERVER_CONFIG_FILE = path.resolve(__dirname, '../live-server.config.json');

export interface LiveServerConfig {
  server: {
    host: string;
    port: number;
    environment: 'production' | 'development' | 'staging';
    corsOrigins: string[];
    trustProxy: boolean;
    bodyLimit: string;
  };
  database: {
    engine: 'sqlite' | 'mysql' | 'dual';
    sqlite: {
      enabled: boolean;
      filePath: string;
      mirrorJson: string;
    };
    mysql: {
      enabled: boolean;
      host: string;
      port: number;
      user: string;
      password?: string;
      database: string;
      autoSync: boolean;
    };
  };
  liveServer: {
    companyName: string;
    publicUrl: string;
    allowRemoteAccess: boolean;
    enableHealthCheck: boolean;
    autoSaveIntervalMinutes: number;
    apiRateLimitPerMin: number;
    secretKey?: string;
  };
}

export const DEFAULT_LIVE_SERVER_CONFIG: LiveServerConfig = {
  server: {
    host: process.env.HOST || '0.0.0.0',
    port: Number(process.env.PORT) || 3000,
    environment: (process.env.NODE_ENV as any) || 'production',
    corsOrigins: ['*'],
    trustProxy: true,
    bodyLimit: '25mb'
  },
  database: {
    engine: 'dual',
    sqlite: {
      enabled: true,
      filePath: 'data/transport.sqlite',
      mirrorJson: 'data/transport_data.json'
    },
    mysql: {
      enabled: false,
      host: process.env.MYSQL_HOST || '127.0.0.1',
      port: Number(process.env.MYSQL_PORT) || 3306,
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'sri_murugan_tms',
      autoSync: false
    }
  },
  liveServer: {
    companyName: 'SRI MURUGAN TRANSPORT',
    publicUrl: process.env.APP_URL || 'http://localhost:3000',
    allowRemoteAccess: true,
    enableHealthCheck: true,
    autoSaveIntervalMinutes: 60,
    apiRateLimitPerMin: 1200,
    secretKey: 'smt-live-token-' + (process.env.LIVE_SERVER_SECRET || 'secret-2026')
  }
};

/**
 * Loads the active live-server.config.json or returns default configuration.
 */
export function getLiveServerConfig(): LiveServerConfig {
  const possiblePaths = [LIVE_SERVER_CONFIG_FILE, ROOT_LIVE_SERVER_CONFIG_FILE];
  for (const p of possiblePaths) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf-8');
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_LIVE_SERVER_CONFIG,
          ...parsed,
          server: { ...DEFAULT_LIVE_SERVER_CONFIG.server, ...(parsed.server || {}) },
          database: {
            ...DEFAULT_LIVE_SERVER_CONFIG.database,
            ...(parsed.database || {}),
            sqlite: { ...DEFAULT_LIVE_SERVER_CONFIG.database.sqlite, ...(parsed.database?.sqlite || {}) },
            mysql: { ...DEFAULT_LIVE_SERVER_CONFIG.database.mysql, ...(parsed.database?.mysql || {}) }
          },
          liveServer: { ...DEFAULT_LIVE_SERVER_CONFIG.liveServer, ...(parsed.liveServer || {}) }
        };
      }
    } catch (err) {
      console.error(`Error reading ${p}:`, err);
    }
  }

  // If file doesn't exist, generate default one in data/ and root
  saveLiveServerConfig(DEFAULT_LIVE_SERVER_CONFIG);
  return { ...DEFAULT_LIVE_SERVER_CONFIG };
}

/**
 * Saves live-server.config.json to data/ and workspace root.
 */
export function saveLiveServerConfig(cfg: Partial<LiveServerConfig>): LiveServerConfig {
  const current = getLiveServerConfig();
  const merged: LiveServerConfig = {
    ...current,
    ...cfg,
    server: { ...current.server, ...(cfg.server || {}) },
    database: {
      ...current.database,
      ...(cfg.database || {}),
      sqlite: { ...current.database.sqlite, ...(cfg.database?.sqlite || {}) },
      mysql: { ...current.database.mysql, ...(cfg.database?.mysql || {}) }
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
  } catch {}

  return merged;
}

/**
 * Health check data for live server monitoring
 */
export function getLiveServerHealth(port = 3000) {
  const memory = process.memoryUsage();
  const uptimeSeconds = Math.floor(process.uptime());
  const config = getLiveServerConfig();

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
      sqlite: {
        active: true,
        file: 'data/transport.sqlite',
        exists: fs.existsSync(path.join(DATA_DIR, 'transport.sqlite'))
      },
      mysql: {
        configured: Boolean(config.database.mysql.enabled),
        host: config.database.mysql.host,
        database: config.database.mysql.database
      }
    },
    timestamp: new Date().toISOString()
  };
}

function formatUptime(sec: number): string {
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m ${seconds}s`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}
