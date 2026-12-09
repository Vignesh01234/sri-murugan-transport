import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');
const MYSQL_CONFIG_FILE = path.join(DATA_DIR, 'mysql_config.json');
export const MYSQL_DUMP_FILE = path.join(DATA_DIR, 'sri_murugan_transport_mysql.sql');

const DEFAULT_MYSQL_CONFIG = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'sri_murugan_tms',
  autoSync: process.env.MYSQL_AUTO_SYNC !== 'false',
  lastSyncStatus: 'disconnected'
};

let mysqlConnected = false;

export function isMySqlConnected() {
  return mysqlConnected;
}

export function sanitizeDbIdentifier(name, fallback = 'sri_murugan_tms') {
  const clean = String(name || '').trim();
  if (/^[a-zA-Z0-9_]{1,64}$/.test(clean)) {
    return clean;
  }
  return fallback;
}

export function getMySqlConfig() {
  try {
    if (fs.existsSync(MYSQL_CONFIG_FILE)) {
      const raw = fs.readFileSync(MYSQL_CONFIG_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_MYSQL_CONFIG,
        ...parsed,
        // Always let explicit environment variables override empty values
        host: parsed.host || process.env.MYSQL_HOST || '127.0.0.1',
        port: Number(parsed.port || process.env.MYSQL_PORT) || 3306,
        user: parsed.user || process.env.MYSQL_USER || 'root',
        password: parsed.password !== undefined ? parsed.password : (process.env.MYSQL_PASSWORD || ''),
        database: sanitizeDbIdentifier(parsed.database || process.env.MYSQL_DATABASE || 'sri_murugan_tms')
      };
    }
  } catch (err) {
    console.error('Failed to read mysql_config.json:', err);
  }
  return { ...DEFAULT_MYSQL_CONFIG };
}

export function saveMySqlConfig(cfg) {
  const current = getMySqlConfig();
  const updated = {
    ...current,
    ...cfg,
    port: Number(cfg.port ?? current.port) || 3306,
    database: sanitizeDbIdentifier(cfg.database ?? current.database)
  };
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(MYSQL_CONFIG_FILE, JSON.stringify(updated, null, 2), 'utf-8');
  return updated;
}

// Escape string for downloadable SQL dump file
function sqlStr(val) {
  if (val === null || val === undefined) return 'NULL';
  const str = String(val)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
  return `'${str}'`;
}

function sqlNum(val) {
  const n = Number(val);
  return isNaN(n) ? '0' : String(n);
}

function sqlBool(val) {
  return val ? '1' : '0';
}

export const MYSQL_TABLES_DDL = {
  company_settings: `CREATE TABLE IF NOT EXISTS company_settings (
  id VARCHAR(32) PRIMARY KEY,
  company_name VARCHAR(255) NOT NULL,
  tagline VARCHAR(255),
  address TEXT,
  phone VARCHAR(150),
  email VARCHAR(150),
  gstin VARCHAR(32),
  lr_prefix VARCHAR(32),
  next_lr_number INT NOT NULL DEFAULT 1001,
  default_payment_type VARCHAR(32),
  gst_enabled TINYINT(1) DEFAULT 0,
  default_gst_rate DECIMAL(5,2) DEFAULT 5.00,
  data_json LONGTEXT NOT NULL,
  updated_at VARCHAR(40)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

  users: `CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  username VARCHAR(64) UNIQUE NOT NULL,
  name VARCHAR(150) NOT NULL,
  role VARCHAR(50) NOT NULL,
  phone VARCHAR(30),
  email VARCHAR(150),
  active TINYINT(1) DEFAULT 1,
  data_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

  cities: `CREATE TABLE IF NOT EXISTS cities (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  state VARCHAR(120) NOT NULL,
  pincode VARCHAR(20),
  active TINYINT(1) DEFAULT 1,
  data_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

  vehicles: `CREATE TABLE IF NOT EXISTS vehicles (
  id VARCHAR(64) PRIMARY KEY,
  vehicle_number VARCHAR(50) UNIQUE NOT NULL,
  vehicle_type VARCHAR(80) NOT NULL,
  capacity VARCHAR(40),
  owner_name VARCHAR(150),
  owner_phone VARCHAR(30),
  insurance_expiry VARCHAR(20),
  fitness_expiry VARCHAR(20),
  active TINYINT(1) DEFAULT 1,
  data_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

  drivers: `CREATE TABLE IF NOT EXISTS drivers (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  license_number VARCHAR(80),
  license_expiry VARCHAR(20),
  assigned_vehicle VARCHAR(50),
  active TINYINT(1) DEFAULT 1,
  data_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

  routes: `CREATE TABLE IF NOT EXISTS routes (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  from_city VARCHAR(120) NOT NULL,
  to_city VARCHAR(120) NOT NULL,
  standard_freight_rate DECIMAL(12,2) DEFAULT 0.00,
  transit_time VARCHAR(50),
  active TINYINT(1) DEFAULT 1,
  data_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

  package_types: `CREATE TABLE IF NOT EXISTS package_types (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  code VARCHAR(20),
  description VARCHAR(255),
  active TINYINT(1) DEFAULT 1,
  data_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

  parties: `CREATE TABLE IF NOT EXISTS parties (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  business_name VARCHAR(200),
  customer_type VARCHAR(40),
  phone VARCHAR(30),
  email VARCHAR(150),
  city VARCHAR(120),
  state VARCHAR(120),
  pincode VARCHAR(20),
  gstin VARCHAR(32),
  opening_balance DECIMAL(12,2) DEFAULT 0.00,
  active TINYINT(1) DEFAULT 1,
  data_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

  lrs: `CREATE TABLE IF NOT EXISTS lrs (
  id VARCHAR(64) PRIMARY KEY,
  lr_number VARCHAR(64) UNIQUE NOT NULL,
  lr_date VARCHAR(20) NOT NULL,
  vehicle_number VARCHAR(50),
  from_city VARCHAR(120) NOT NULL,
  to_city VARCHAR(120) NOT NULL,
  status VARCHAR(32) NOT NULL,
  consignor_name VARCHAR(200) NOT NULL,
  consignee_name VARCHAR(200) NOT NULL,
  total_packages INT DEFAULT 0,
  total_weight DECIMAL(12,2) DEFAULT 0.00,
  freight_amount DECIMAL(12,2) DEFAULT 0.00,
  grand_total DECIMAL(12,2) DEFAULT 0.00,
  paid_amount DECIMAL(12,2) DEFAULT 0.00,
  balance_due DECIMAL(12,2) DEFAULT 0.00,
  payment_type VARCHAR(32) NOT NULL,
  payment_status VARCHAR(32) NOT NULL,
  invoice_number VARCHAR(100),
  eway_bill_number VARCHAR(100),
  booking_staff VARCHAR(120),
  created_at VARCHAR(40),
  data_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

  lr_items: `CREATE TABLE IF NOT EXISTS lr_items (
  id VARCHAR(64) PRIMARY KEY,
  lr_id VARCHAR(64) NOT NULL,
  lr_number VARCHAR(64) NOT NULL,
  serial_no INT NOT NULL,
  description VARCHAR(255) NOT NULL,
  package_type VARCHAR(100),
  packages INT DEFAULT 0,
  weight DECIMAL(12,2) DEFAULT 0.00,
  rate DECIMAL(12,2) DEFAULT 0.00,
  rate_basis VARCHAR(20),
  amount DECIMAL(12,2) DEFAULT 0.00,
  INDEX idx_lr_items_lr_id (lr_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

  payments: `CREATE TABLE IF NOT EXISTS payments (
  id VARCHAR(64) PRIMARY KEY,
  lr_id VARCHAR(64) NOT NULL,
  lr_number VARCHAR(64) NOT NULL,
  party_name VARCHAR(200) NOT NULL,
  payment_date VARCHAR(20) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  payment_method VARCHAR(40),
  transaction_ref VARCHAR(120),
  received_by VARCHAR(120),
  data_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

  expenses: `CREATE TABLE IF NOT EXISTS expenses (
  id VARCHAR(64) PRIMARY KEY,
  expense_date VARCHAR(20) NOT NULL,
  category VARCHAR(80) NOT NULL,
  description VARCHAR(255) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  vehicle_number VARCHAR(50),
  route VARCHAR(150),
  payment_method VARCHAR(40),
  data_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

  audit_logs: `CREATE TABLE IF NOT EXISTS audit_logs (
  id VARCHAR(64) PRIMARY KEY,
  action VARCHAR(120) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  details TEXT NOT NULL,
  performed_by VARCHAR(120) NOT NULL,
  timestamp VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`
};

export const TABLE_COLUMNS = {
  company_settings: ['id', 'company_name', 'tagline', 'address', 'phone', 'email', 'gstin', 'lr_prefix', 'next_lr_number', 'default_payment_type', 'gst_enabled', 'default_gst_rate', 'updated_at'],
  users: ['id', 'username', 'name', 'role', 'phone', 'email', 'active'],
  cities: ['id', 'name', 'state', 'pincode', 'active'],
  vehicles: ['id', 'vehicle_number', 'vehicle_type', 'capacity', 'owner_name', 'owner_phone', 'insurance_expiry', 'fitness_expiry', 'active'],
  drivers: ['id', 'name', 'phone', 'license_number', 'license_expiry', 'assigned_vehicle', 'active'],
  routes: ['id', 'name', 'from_city', 'to_city', 'standard_freight_rate', 'transit_time', 'active'],
  package_types: ['id', 'name', 'code', 'description', 'active'],
  parties: ['id', 'name', 'business_name', 'customer_type', 'phone', 'email', 'city', 'state', 'pincode', 'gstin', 'opening_balance', 'active'],
  lrs: ['id', 'lr_number', 'lr_date', 'vehicle_number', 'from_city', 'to_city', 'status', 'consignor_name', 'consignee_name', 'total_packages', 'total_weight', 'freight_amount', 'grand_total', 'paid_amount', 'balance_due', 'payment_type', 'payment_status', 'invoice_number', 'eway_bill_number', 'booking_staff', 'created_at'],
  lr_items: ['id', 'lr_id', 'lr_number', 'serial_no', 'description', 'package_type', 'packages', 'weight', 'rate', 'rate_basis', 'amount'],
  payments: ['id', 'lr_id', 'lr_number', 'party_name', 'payment_date', 'amount', 'payment_method', 'transaction_ref', 'received_by'],
  expenses: ['id', 'expense_date', 'category', 'description', 'amount', 'vehicle_number', 'route', 'payment_method'],
  audit_logs: ['id', 'action', 'entity_type', 'entity_id', 'details', 'performed_by', 'timestamp']
};

/**
 * Generates a standard MySQL 8.0 / MariaDB .sql dump file on disk
 * for phpMyAdmin, MySQL Workbench, or CLI import anytime.
 */
export function generateMySqlDumpFile(state, dbName = 'sri_murugan_tms') {
  const safeDb = sanitizeDbIdentifier(dbName);
  const lines = [];
  const now = new Date().toISOString();
  lines.push(`-- ============================================================================`);
  lines.push(`-- SRI MURUGAN TRANSPORT - COMPLETE MYSQL / MARIADB SERVER DATABASE`);
  lines.push(`-- Generated At: ${now}`);
  lines.push(`-- Compatible With: MySQL 5.7+, MySQL 8.0+, MariaDB 10.x+, XAMPP, WAMP, Laragon`);
  lines.push(`-- ============================================================================`);
  lines.push(`-- HOW TO IMPORT ON MYSQL SERVER:`);
  lines.push(`--   Option A (Command Line): mysql -u root -p < sri_murugan_transport_mysql.sql`);
  lines.push(`--   Option B (phpMyAdmin / MySQL Workbench): Open Import -> Select this file`);
  lines.push(`-- ============================================================================\n`);
  lines.push(`SET NAMES utf8mb4;`);
  lines.push(`SET FOREIGN_KEY_CHECKS = 0;\n`);
  lines.push(`CREATE DATABASE IF NOT EXISTS \`${safeDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
  lines.push(`USE \`${safeDb}\`;\n`);

  for (const [tableName, ddl] of Object.entries(MYSQL_TABLES_DDL)) {
    lines.push(`-- Table structure for \`${tableName}\``);
    lines.push(`DROP TABLE IF EXISTS \`${tableName}\`;`);
    lines.push(ddl);
    lines.push('');
  }

  const s = state.settings;
  lines.push(`-- Data for table \`company_settings\``);
  lines.push(`INSERT INTO \`company_settings\` VALUES ('default', ${sqlStr(s.companyName)}, ${sqlStr(s.tagline || '')}, ${sqlStr(s.address)}, ${sqlStr(s.phone)}, ${sqlStr(s.email)}, ${sqlStr(s.gstin)}, ${sqlStr(s.lrPrefix)}, ${sqlNum(s.nextLrNumber)}, ${sqlStr(s.defaultPaymentType)}, ${sqlBool(s.gstEnabled)}, ${sqlNum(s.defaultGstRate)}, ${sqlStr(JSON.stringify(s))}, ${sqlStr(now)});\n`);

  if (state.users.length > 0) {
    lines.push(`-- Data for table \`users\``);
    for (const u of state.users) {
      lines.push(`INSERT INTO \`users\` VALUES (${sqlStr(u.id)}, ${sqlStr(u.username)}, ${sqlStr(u.name)}, ${sqlStr(u.role)}, ${sqlStr(u.phone || '')}, ${sqlStr(u.email || '')}, ${sqlBool(u.active)}, ${sqlStr(JSON.stringify(u))});`);
    }
    lines.push('');
  }
  if (state.cities.length > 0) {
    lines.push(`-- Data for table \`cities\``);
    for (const c of state.cities) {
      lines.push(`INSERT INTO \`cities\` VALUES (${sqlStr(c.id)}, ${sqlStr(c.name)}, ${sqlStr(c.state)}, ${sqlStr(c.pincode || '')}, ${sqlBool(c.active)}, ${sqlStr(JSON.stringify(c))});`);
    }
    lines.push('');
  }
  if (state.vehicles.length > 0) {
    lines.push(`-- Data for table \`vehicles\``);
    for (const v of state.vehicles) {
      lines.push(`INSERT INTO \`vehicles\` VALUES (${sqlStr(v.id)}, ${sqlStr(v.vehicleNumber)}, ${sqlStr(v.vehicleType)}, ${sqlStr(v.capacity || '')}, ${sqlStr(v.ownerName || '')}, ${sqlStr(v.ownerPhone || '')}, ${sqlStr(v.insuranceExpiry || '')}, ${sqlStr(v.fitnessExpiry || '')}, ${sqlBool(v.active)}, ${sqlStr(JSON.stringify(v))});`);
    }
    lines.push('');
  }
  if (state.drivers.length > 0) {
    lines.push(`-- Data for table \`drivers\``);
    for (const d of state.drivers) {
      lines.push(`INSERT INTO \`drivers\` VALUES (${sqlStr(d.id)}, ${sqlStr(d.name)}, ${sqlStr(d.phone)}, ${sqlStr(d.licenseNumber || '')}, ${sqlStr(d.licenseExpiry || '')}, ${sqlStr(d.assignedVehicle || '')}, ${sqlBool(d.active)}, ${sqlStr(JSON.stringify(d))});`);
    }
    lines.push('');
  }
  if (state.routes.length > 0) {
    lines.push(`-- Data for table \`routes\``);
    for (const r of state.routes) {
      lines.push(`INSERT INTO \`routes\` VALUES (${sqlStr(r.id)}, ${sqlStr(r.name)}, ${sqlStr(r.fromCity)}, ${sqlStr(r.toCity)}, ${sqlNum(r.standardFreightRate)}, ${sqlStr(r.transitTime || '')}, ${sqlBool(r.active)}, ${sqlStr(JSON.stringify(r))});`);
    }
    lines.push('');
  }
  if (state.packageTypes && state.packageTypes.length > 0) {
    lines.push(`-- Data for table \`package_types\``);
    for (const p of state.packageTypes) {
      lines.push(`INSERT INTO \`package_types\` VALUES (${sqlStr(p.id)}, ${sqlStr(p.name)}, ${sqlStr(p.code || '')}, ${sqlStr(p.description || '')}, ${sqlBool(p.active)}, ${sqlStr(JSON.stringify(p))});`);
    }
    lines.push('');
  }
  if (state.parties.length > 0) {
    lines.push(`-- Data for table \`parties\``);
    for (const p of state.parties) {
      lines.push(`INSERT INTO \`parties\` VALUES (${sqlStr(p.id)}, ${sqlStr(p.name)}, ${sqlStr(p.businessName || '')}, ${sqlStr(p.customerType || 'Both')}, ${sqlStr(p.phone || '')}, ${sqlStr(p.email || '')}, ${sqlStr(p.city || '')}, ${sqlStr(p.state || '')}, ${sqlStr(p.pincode || '')}, ${sqlStr(p.gstin || '')}, ${sqlNum(p.openingBalance)}, ${sqlBool(p.active)}, ${sqlStr(JSON.stringify(p))});`);
    }
    lines.push('');
  }
  if (state.lrs.length > 0) {
    lines.push(`-- Data for table \`lrs\``);
    for (const lr of state.lrs) {
      lines.push(`INSERT INTO \`lrs\` VALUES (${sqlStr(lr.id)}, ${sqlStr(lr.lrNumber)}, ${sqlStr(lr.lrDate)}, ${sqlStr(lr.vehicleNumber || '')}, ${sqlStr(lr.fromCity)}, ${sqlStr(lr.toCity)}, ${sqlStr(lr.status)}, ${sqlStr(lr.consignorName)}, ${sqlStr(lr.consigneeName)}, ${sqlNum(lr.totalPackages)}, ${sqlNum(lr.totalWeight)}, ${sqlNum(lr.freightAmount)}, ${sqlNum(lr.grandTotal)}, ${sqlNum(lr.paidAmount)}, ${sqlNum(lr.balanceDue)}, ${sqlStr(lr.paymentType)}, ${sqlStr(lr.paymentStatus)}, ${sqlStr(lr.invoiceNumber || '')}, ${sqlStr(lr.ewayBillNumber || '')}, ${sqlStr(lr.bookingStaff || '')}, ${sqlStr(lr.createdAt || '')}, ${sqlStr(JSON.stringify(lr))});`);
    }
    lines.push('');
    lines.push(`-- Data for table \`lr_items\``);
    for (const lr of state.lrs) {
      if (Array.isArray(lr.items)) {
        lr.items.forEach((item, idx) => {
          const itemId = `${lr.id}-itm-${idx + 1}`;
          lines.push(`INSERT INTO \`lr_items\` VALUES (${sqlStr(itemId)}, ${sqlStr(lr.id)}, ${sqlStr(lr.lrNumber)}, ${sqlNum(item.serialNo || idx + 1)}, ${sqlStr(item.description || '')}, ${sqlStr(item.packageType || 'Carton Box')}, ${sqlNum(item.packages)}, ${sqlNum(item.weight)}, ${sqlNum(item.rate)}, ${sqlStr(item.rateBasis || 'per_pkg')}, ${sqlNum(item.amount)});`);
        });
      }
    }
    lines.push('');
  }
  if (state.payments.length > 0) {
    lines.push(`-- Data for table \`payments\``);
    for (const p of state.payments) {
      lines.push(`INSERT INTO \`payments\` VALUES (${sqlStr(p.id)}, ${sqlStr(p.lrId)}, ${sqlStr(p.lrNumber)}, ${sqlStr(p.partyName)}, ${sqlStr(p.paymentDate)}, ${sqlNum(p.amount)}, ${sqlStr(p.paymentMethod || 'Cash')}, ${sqlStr(p.transactionRef || '')}, ${sqlStr(p.receivedBy || '')}, ${sqlStr(JSON.stringify(p))});`);
    }
    lines.push('');
  }
  if (state.expenses.length > 0) {
    lines.push(`-- Data for table \`expenses\``);
    for (const e of state.expenses) {
      lines.push(`INSERT INTO \`expenses\` VALUES (${sqlStr(e.id)}, ${sqlStr(e.expenseDate)}, ${sqlStr(e.category)}, ${sqlStr(e.description)}, ${sqlNum(e.amount)}, ${sqlStr(e.vehicleNumber || '')}, ${sqlStr(e.route || '')}, ${sqlStr(e.paymentMethod || 'Cash')}, ${sqlStr(JSON.stringify(e))});`);
    }
    lines.push('');
  }
  if (state.auditLogs.length > 0) {
    lines.push(`-- Data for table \`audit_logs\``);
    for (const a of state.auditLogs.slice(0, 200)) {
      lines.push(`INSERT INTO \`audit_logs\` VALUES (${sqlStr(a.id)}, ${sqlStr(a.action)}, ${sqlStr(a.entityType)}, ${sqlStr(a.entityId)}, ${sqlStr(a.details)}, ${sqlStr(a.performedBy)}, ${sqlStr(a.timestamp)});`);
    }
    lines.push('');
  }

  lines.push(`SET FOREIGN_KEY_CHECKS = 1;`);
  const sqlContent = lines.join('\n');
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(MYSQL_DUMP_FILE, sqlContent, 'utf-8');
  return sqlContent;
}

/**
 * Ensures database & all 13 tables exist on the connected MySQL server.
 */
async function ensureSchema(conn, safeDb) {
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${safeDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.changeUser({ database: safeDb });
  for (const ddl of Object.values(MYSQL_TABLES_DDL)) {
    await conn.query(ddl);
  }
}

/**
 * Attempts to initialize and synchronize with the configured MySQL server on startup.
 * If MySQL already contains records, loads them into memory; if empty, seeds schema and rows.
 */
export async function initMySqlDatabase(currentState) {
  const cfg = getMySqlConfig();
  const safeDb = sanitizeDbIdentifier(cfg.database);
  let conn = null;
  try {
    conn = await mysql.createConnection({
      host: cfg.host,
      port: Number(cfg.port) || 3306,
      user: cfg.user,
      password: cfg.password || undefined,
      connectTimeout: 3500
    });
    await ensureSchema(conn, safeDb);
    const [existingSettings] = await conn.query('SELECT COUNT(*) AS cnt FROM `company_settings`');
    const hasData = Number(existingSettings?.[0]?.cnt || 0) > 0;
    await conn.end();
    conn = null;

    mysqlConnected = true;

    if (hasData) {
      const pulled = await syncPullFromMySql(currentState, cfg);
      if (pulled.success && pulled.state) {
        console.log(`MySQL connected (${safeDb} @ ${cfg.host}:${cfg.port}) — loaded ${pulled.rowsPulled} records from MySQL.`);
        return { connected: true, loadedFromMySql: true, state: pulled.state };
      }
    }

    const pushed = await syncPushToMySql(currentState, cfg);
    if (pushed.success) {
      console.log(`MySQL connected (${safeDb} @ ${cfg.host}:${cfg.port}) — initialized ${pushed.tablesSynced} tables (${pushed.rowsSynced} rows).`);
      return { connected: true, loadedFromMySql: false, state: currentState };
    }
    return { connected: false, loadedFromMySql: false, state: currentState };
  } catch (err) {
    mysqlConnected = false;
    console.warn(`MySQL server not reachable at ${cfg.host}:${cfg.port} (${err.message}). Running with local JSON mirror & auto-generated MySQL dump until MySQL is started.`);
    return { connected: false, loadedFromMySql: false, state: currentState };
  } finally {
    if (conn) {
      try { await conn.end(); } catch { }
    }
  }
}

/**
 * Tests connection to a live MySQL / MariaDB server on localhost or LAN.
 */
export async function testMySqlConnection(configOverride) {
  const cfg = { ...getMySqlConfig(), ...configOverride };
  const safeDb = sanitizeDbIdentifier(cfg.database);
  const start = Date.now();
  let conn = null;
  try {
    conn = await mysql.createConnection({
      host: cfg.host,
      port: Number(cfg.port) || 3306,
      user: cfg.user,
      password: cfg.password || undefined,
      connectTimeout: 4000
    });
    const [verRows] = await conn.query('SELECT VERSION() AS version');
    const version = verRows?.[0]?.version || 'MySQL Compatible Server';
    const [dbRows] = await conn.query('SHOW DATABASES LIKE ?', [safeDb]);
    const databaseExists = Array.isArray(dbRows) && dbRows.length > 0;
    let tableCount = 0;
    if (databaseExists) {
      await conn.changeUser({ database: safeDb });
      const [tblRows] = await conn.query('SHOW TABLES');
      tableCount = Array.isArray(tblRows) ? tblRows.length : 0;
    }
    const latencyMs = Date.now() - start;
    mysqlConnected = true;
    saveMySqlConfig({
      ...cfg,
      database: safeDb,
      lastSyncStatus: 'connected',
      lastErrorMessage: undefined
    });
    return {
      connected: true,
      version,
      databaseExists,
      tableCount,
      latencyMs
    };
  } catch (err) {
    mysqlConnected = false;
    saveMySqlConfig({
      ...cfg,
      database: safeDb,
      lastSyncStatus: 'error',
      lastErrorMessage: err.message || 'Connection refused'
    });
    return {
      connected: false,
      error: err.message || 'Unable to connect to MySQL Server'
    };
  } finally {
    if (conn) {
      try { await conn.end(); } catch { }
    }
  }
}

/**
 * Creates database + all 13 tables in the target MySQL Server and pushes all records
 * safely using parameterized queries inside a transaction.
 */
export async function syncPushToMySql(state, configOverride) {
  const cfg = { ...getMySqlConfig(), ...configOverride };
  const safeDb = sanitizeDbIdentifier(cfg.database);
  let conn = null;
  try {
    conn = await mysql.createConnection({
      host: cfg.host,
      port: Number(cfg.port) || 3306,
      user: cfg.user,
      password: cfg.password || undefined,
      connectTimeout: 5000
    });

    await ensureSchema(conn, safeDb);
    await conn.beginTransaction();

    try {
      await conn.query('SET FOREIGN_KEY_CHECKS = 0');
      for (const tableName of Object.keys(MYSQL_TABLES_DDL)) {
        await conn.query(`DELETE FROM \`${tableName}\``);
      }

      const now = new Date().toISOString();
      const s = state.settings;
      await conn.execute(
        'INSERT INTO `company_settings` VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          'default',
          s.companyName || '',
          s.tagline || '',
          s.address || '',
          s.phone || '',
          s.email || '',
          s.gstin || '',
          s.lrPrefix || '',
          Number(s.nextLrNumber) || 1001,
          s.defaultPaymentType || 'To Pay',
          s.gstEnabled ? 1 : 0,
          Number(s.defaultGstRate) || 5,
          JSON.stringify(s),
          now
        ]
      );

      for (const u of state.users) {
        await conn.execute(
          'INSERT INTO `users` VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [u.id, u.username, u.name, u.role, u.phone || '', u.email || '', u.active ? 1 : 0, JSON.stringify(u)]
        );
      }

      for (const c of state.cities) {
        await conn.execute(
          'INSERT INTO `cities` VALUES (?, ?, ?, ?, ?, ?)',
          [c.id, c.name, c.state, c.pincode || '', c.active ? 1 : 0, JSON.stringify(c)]
        );
      }

      for (const v of state.vehicles) {
        await conn.execute(
          'INSERT INTO `vehicles` VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [v.id, v.vehicleNumber, v.vehicleType, v.capacity || '', v.ownerName || '', v.ownerPhone || '', v.insuranceExpiry || '', v.fitnessExpiry || '', v.active ? 1 : 0, JSON.stringify(v)]
        );
      }

      for (const d of state.drivers) {
        await conn.execute(
          'INSERT INTO `drivers` VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [d.id, d.name, d.phone, d.licenseNumber || '', d.licenseExpiry || '', d.assignedVehicle || '', d.active ? 1 : 0, JSON.stringify(d)]
        );
      }

      for (const r of state.routes) {
        await conn.execute(
          'INSERT INTO `routes` VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [r.id, r.name, r.fromCity, r.toCity, Number(r.standardFreightRate) || 0, r.transitTime || '', r.active ? 1 : 0, JSON.stringify(r)]
        );
      }

      for (const p of state.packageTypes || []) {
        await conn.execute(
          'INSERT INTO `package_types` VALUES (?, ?, ?, ?, ?, ?)',
          [p.id, p.name, p.code || '', p.description || '', p.active ? 1 : 0, JSON.stringify(p)]
        );
      }

      for (const p of state.parties) {
        await conn.execute(
          'INSERT INTO `parties` VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [p.id, p.name, p.businessName || '', p.customerType || 'Both', p.phone || '', p.email || '', p.city || '', p.state || '', p.pincode || '', p.gstin || '', Number(p.openingBalance) || 0, p.active ? 1 : 0, JSON.stringify(p)]
        );
      }

      for (const lr of state.lrs) {
        await conn.execute(
          'INSERT INTO `lrs` VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            lr.id,
            lr.lrNumber,
            lr.lrDate,
            lr.vehicleNumber || '',
            lr.fromCity,
            lr.toCity,
            lr.status,
            lr.consignorName,
            lr.consigneeName,
            Number(lr.totalPackages) || 0,
            Number(lr.totalWeight) || 0,
            Number(lr.freightAmount) || 0,
            Number(lr.grandTotal) || 0,
            Number(lr.paidAmount) || 0,
            Number(lr.balanceDue) || 0,
            lr.paymentType,
            lr.paymentStatus,
            lr.invoiceNumber || '',
            lr.ewayBillNumber || '',
            lr.bookingStaff || '',
            lr.createdAt || '',
            JSON.stringify(lr)
          ]
        );
        if (Array.isArray(lr.items)) {
          for (let idx = 0; idx < lr.items.length; idx++) {
            const item = lr.items[idx];
            const itemId = `${lr.id}-itm-${idx + 1}`;
            await conn.execute(
              'INSERT INTO `lr_items` VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [
                itemId,
                lr.id,
                lr.lrNumber,
                Number(item.serialNo) || idx + 1,
                item.description || '',
                item.packageType || 'Carton Box',
                Number(item.packages) || 0,
                Number(item.weight) || 0,
                Number(item.rate) || 0,
                item.rateBasis || 'per_pkg',
                Number(item.amount) || 0
              ]
            );
          }
        }
      }

      for (const p of state.payments) {
        await conn.execute(
          'INSERT INTO `payments` VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [p.id, p.lrId, p.lrNumber, p.partyName, p.paymentDate, Number(p.amount) || 0, p.paymentMethod || 'Cash', p.transactionRef || '', p.receivedBy || '', JSON.stringify(p)]
        );
      }

      for (const e of state.expenses) {
        await conn.execute(
          'INSERT INTO `expenses` VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [e.id, e.expenseDate, e.category, e.description, Number(e.amount) || 0, e.vehicleNumber || '', e.route || '', e.paymentMethod || 'Cash', JSON.stringify(e)]
        );
      }

      for (const a of state.auditLogs.slice(0, 200)) {
        await conn.execute(
          'INSERT INTO `audit_logs` VALUES (?, ?, ?, ?, ?, ?, ?)',
          [a.id, a.action, a.entityType, a.entityId, a.details, a.performedBy, a.timestamp]
        );
      }

      await conn.query('SET FOREIGN_KEY_CHECKS = 1');
      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    }

    generateMySqlDumpFile(state, safeDb);

    const rowsSynced = 1 +
      state.users.length +
      state.cities.length +
      state.vehicles.length +
      state.drivers.length +
      state.routes.length +
      (state.packageTypes?.length || 0) +
      state.parties.length +
      state.lrs.length +
      state.lrs.reduce((sum, l) => sum + (l.items?.length || 0), 0) +
      state.payments.length +
      state.expenses.length +
      Math.min(state.auditLogs.length, 200);

    mysqlConnected = true;
    saveMySqlConfig({
      ...cfg,
      database: safeDb,
      lastSyncedAt: new Date().toISOString(),
      lastSyncStatus: 'connected',
      lastErrorMessage: undefined
    });

    return {
      success: true,
      tablesSynced: Object.keys(MYSQL_TABLES_DDL).length,
      rowsSynced,
      database: safeDb
    };
  } catch (err) {
    mysqlConnected = false;
    saveMySqlConfig({
      ...cfg,
      database: safeDb,
      lastSyncStatus: 'error',
      lastErrorMessage: err.message || 'Failed to sync to MySQL'
    });
    return {
      success: false,
      tablesSynced: 0,
      rowsSynced: 0,
      database: safeDb,
      error: err.message || 'Failed to push data to MySQL Server'
    };
  } finally {
    if (conn) {
      try { await conn.end(); } catch { }
    }
  }
}

/**
 * Pulls all records from the live MySQL Server into AppDatabaseState.
 */
export async function syncPullFromMySql(currentState, configOverride) {
  const cfg = { ...getMySqlConfig(), ...configOverride };
  const safeDb = sanitizeDbIdentifier(cfg.database);
  let conn = null;
  try {
    conn = await mysql.createConnection({
      host: cfg.host,
      port: Number(cfg.port) || 3306,
      user: cfg.user,
      password: cfg.password || undefined,
      database: safeDb,
      connectTimeout: 5000
    });

    const parseJsonRows = async (tableName, fallback) => {
      try {
        const [rows] = await conn.query(`SELECT data_json FROM \`${tableName}\``);
        if (Array.isArray(rows) && rows.length > 0) {
          return rows.map((r) => JSON.parse(r.data_json));
        }
      } catch { }
      return fallback;
    };

    const settingsArr = await parseJsonRows('company_settings', [currentState.settings]);
    const users = await parseJsonRows('users', currentState.users);
    const cities = await parseJsonRows('cities', currentState.cities);
    const vehicles = await parseJsonRows('vehicles', currentState.vehicles);
    const drivers = await parseJsonRows('drivers', currentState.drivers);
    const routes = await parseJsonRows('routes', currentState.routes);
    const packageTypes = await parseJsonRows('package_types', currentState.packageTypes || []);
    const parties = await parseJsonRows('parties', currentState.parties);
    const lrs = await parseJsonRows('lrs', currentState.lrs);
    const payments = await parseJsonRows('payments', currentState.payments);
    const expenses = await parseJsonRows('expenses', currentState.expenses);

    let auditLogs = currentState.auditLogs;
    try {
      const [aRows] = await conn.query('SELECT id, action, entity_type, entity_id, details, performed_by, timestamp FROM `audit_logs` ORDER BY timestamp DESC LIMIT 200');
      if (Array.isArray(aRows) && aRows.length > 0) {
        auditLogs = aRows.map(a => ({
          id: a.id,
          action: a.action,
          entityType: a.entity_type,
          entityId: a.entity_id,
          details: a.details,
          performedBy: a.performed_by,
          timestamp: a.timestamp
        }));
      }
    } catch { }

    const newState = {
      settings: settingsArr[0] || currentState.settings,
      users,
      cities,
      vehicles,
      drivers,
      routes,
      packageTypes,
      parties,
      lrs,
      payments,
      expenses,
      auditLogs
    };

    const rowsPulled = users.length + cities.length + vehicles.length + drivers.length +
      routes.length + packageTypes.length + parties.length + lrs.length +
      payments.length + expenses.length;

    mysqlConnected = true;
    saveMySqlConfig({
      ...cfg,
      database: safeDb,
      lastSyncedAt: new Date().toISOString(),
      lastSyncStatus: 'connected',
      lastErrorMessage: undefined
    });

    return {
      success: true,
      state: newState,
      rowsPulled
    };
  } catch (err) {
    mysqlConnected = false;
    return {
      success: false,
      error: err.message || 'Failed to pull data from MySQL server'
    };
  } finally {
    if (conn) {
      try { await conn.end(); } catch { }
    }
  }
}

/**
 * Builds relational rows for a table from in-memory state (used for fast table previews
 * and fallback query execution when the local MySQL daemon is not running).
 */
export function getTableRowsFromState(tableName, state) {
  switch (tableName) {
    case 'company_settings': {
      const s = state.settings || {};
      return [{
        id: 'default',
        company_name: s.companyName || '',
        tagline: s.tagline || '',
        address: s.address || '',
        phone: s.phone || '',
        email: s.email || '',
        gstin: s.gstin || '',
        lr_prefix: s.lrPrefix || '',
        next_lr_number: Number(s.nextLrNumber) || 1001,
        default_payment_type: s.defaultPaymentType || 'To Pay',
        gst_enabled: s.gstEnabled ? 1 : 0,
        default_gst_rate: Number(s.defaultGstRate) || 5,
        updated_at: new Date().toISOString()
      }];
    }
    case 'users':
      return (state.users || []).map(u => ({
        id: u.id, username: u.username, name: u.name, role: u.role,
        phone: u.phone || '', email: u.email || '', active: u.active ? 1 : 0
      }));
    case 'cities':
      return (state.cities || []).map(c => ({
        id: c.id, name: c.name, state: c.state, pincode: c.pincode || '', active: c.active ? 1 : 0
      }));
    case 'vehicles':
      return (state.vehicles || []).map(v => ({
        id: v.id, vehicle_number: v.vehicleNumber, vehicle_type: v.vehicleType,
        capacity: v.capacity || '', owner_name: v.ownerName || '', owner_phone: v.ownerPhone || '',
        insurance_expiry: v.insuranceExpiry || '', fitness_expiry: v.fitnessExpiry || '', active: v.active ? 1 : 0
      }));
    case 'drivers':
      return (state.drivers || []).map(d => ({
        id: d.id, name: d.name, phone: d.phone, license_number: d.licenseNumber || '',
        license_expiry: d.licenseExpiry || '', assigned_vehicle: d.assignedVehicle || '', active: d.active ? 1 : 0
      }));
    case 'routes':
      return (state.routes || []).map(r => ({
        id: r.id, name: r.name, from_city: r.fromCity, to_city: r.toCity,
        standard_freight_rate: Number(r.standardFreightRate) || 0, transit_time: r.transitTime || '', active: r.active ? 1 : 0
      }));
    case 'package_types':
      return (state.packageTypes || []).map(p => ({
        id: p.id, name: p.name, code: p.code || '', description: p.description || '', active: p.active ? 1 : 0
      }));
    case 'parties':
      return (state.parties || []).map(p => ({
        id: p.id, name: p.name, business_name: p.businessName || '', customer_type: p.customerType || 'Both',
        phone: p.phone || '', email: p.email || '', city: p.city || '', state: p.state || '',
        pincode: p.pincode || '', gstin: p.gstin || '', opening_balance: Number(p.openingBalance) || 0, active: p.active ? 1 : 0
      }));
    case 'lrs':
      return (state.lrs || []).map(lr => ({
        id: lr.id, lr_number: lr.lrNumber, lr_date: lr.lrDate, vehicle_number: lr.vehicleNumber || '',
        from_city: lr.fromCity, to_city: lr.toCity, status: lr.status,
        consignor_name: lr.consignorName, consignee_name: lr.consigneeName,
        total_packages: Number(lr.totalPackages) || 0, total_weight: Number(lr.totalWeight) || 0,
        freight_amount: Number(lr.freightAmount) || 0, grand_total: Number(lr.grandTotal) || 0,
        paid_amount: Number(lr.paidAmount) || 0, balance_due: Number(lr.balanceDue) || 0,
        payment_type: lr.paymentType, payment_status: lr.paymentStatus,
        invoice_number: lr.invoiceNumber || '', eway_bill_number: lr.ewayBillNumber || '',
        booking_staff: lr.bookingStaff || '', created_at: lr.createdAt || ''
      }));
    case 'lr_items': {
      const items = [];
      for (const lr of state.lrs || []) {
        if (Array.isArray(lr.items)) {
          lr.items.forEach((item, idx) => {
            items.push({
              id: `${lr.id}-itm-${idx + 1}`,
              lr_id: lr.id,
              lr_number: lr.lrNumber,
              serial_no: Number(item.serialNo) || idx + 1,
              description: item.description || '',
              package_type: item.packageType || 'Carton Box',
              packages: Number(item.packages) || 0,
              weight: Number(item.weight) || 0,
              rate: Number(item.rate) || 0,
              rate_basis: item.rateBasis || 'per_pkg',
              amount: Number(item.amount) || 0
            });
          });
        }
      }
      return items;
    }
    case 'payments':
      return (state.payments || []).map(p => ({
        id: p.id, lr_id: p.lrId, lr_number: p.lrNumber, party_name: p.partyName,
        payment_date: p.paymentDate, amount: Number(p.amount) || 0,
        payment_method: p.paymentMethod || 'Cash', transaction_ref: p.transactionRef || '', received_by: p.receivedBy || ''
      }));
    case 'expenses':
      return (state.expenses || []).map(e => ({
        id: e.id, expense_date: e.expenseDate, category: e.category, description: e.description,
        amount: Number(e.amount) || 0, vehicle_number: e.vehicleNumber || '',
        route: e.route || '', payment_method: e.paymentMethod || 'Cash'
      }));
    case 'audit_logs':
      return (state.auditLogs || []).slice(0, 200).map(a => ({
        id: a.id, action: a.action, entity_type: a.entityType, entity_id: a.entityId,
        details: a.details, performed_by: a.performedBy, timestamp: a.timestamp
      }));
    default:
      return [];
  }
}

/**
 * Executes a read-only SQL query against the live MySQL server when connected,
 * or falls back cleanly to evaluating standard queries against in-memory relational tables.
 */
export async function executeSqlConsoleQuery(rawQuery, state) {
  const start = Date.now();
  const trimmed = (rawQuery || '').trim().replace(/;+\s*$/, '');
  if (!trimmed) {
    throw new Error('SQL query cannot be empty');
  }

  // Block multi-statement or write queries in the interactive console
  if (trimmed.includes(';')) {
    throw new Error('Only a single read-only SQL statement is allowed per execution.');
  }

  const upper = trimmed.toUpperCase();
  const isReadOnly =
    upper.startsWith('SELECT') ||
    upper.startsWith('SHOW TABLES') ||
    upper.startsWith('SHOW COLUMNS') ||
    upper.startsWith('DESCRIBE ') ||
    upper.startsWith('DESC ') ||
    upper.startsWith('EXPLAIN ');

  if (!isReadOnly) {
    throw new Error('Only SELECT, SHOW TABLES, DESCRIBE, and EXPLAIN queries are allowed in the interactive query console.');
  }

  const cfg = getMySqlConfig();
  const safeDb = sanitizeDbIdentifier(cfg.database);

  // 1. Try live MySQL execution first if connected or configured
  if (mysqlConnected) {
    let conn = null;
    try {
      conn = await mysql.createConnection({
        host: cfg.host,
        port: Number(cfg.port) || 3306,
        user: cfg.user,
        password: cfg.password || undefined,
        database: safeDb,
        connectTimeout: 4000
      });
      const [rows, fields] = await conn.query(trimmed);
      const executionTimeMs = Date.now() - start;
      if (!Array.isArray(rows) || rows.length === 0) {
        const cols = Array.isArray(fields) ? fields.map(f => f.name) : [];
        return { columns: cols, rows: [], rowCount: 0, executionTimeMs, source: 'mysql' };
      }
      const isSelectStar = /SELECT\s+\*\s+FROM/i.test(trimmed);
      let cols = Object.keys(rows[0]);
      if (isSelectStar && cols.includes('data_json') && cols.length > 2) {
        cols = cols.filter(c => c !== 'data_json');
      }
      const matrix = rows.map(r => cols.map(c => r[c]));
      return { columns: cols, rows: matrix, rowCount: matrix.length, executionTimeMs, source: 'mysql' };
    } catch (err) {
      // If connection dropped, mark disconnected and fall back below
      if (err.code === 'ECONNREFUSED' || err.code === 'PROTOCOL_CONNECTION_LOST') {
        mysqlConnected = false;
      } else {
        throw err;
      }
    } finally {
      if (conn) {
        try { await conn.end(); } catch { }
      }
    }
  }

  // 2. Fallback evaluator for local JSON mirror mode (when local MySQL daemon is stopped)
  if (/^SHOW\s+TABLES$/i.test(trimmed)) {
    const tables = Object.keys(MYSQL_TABLES_DDL);
    return {
      columns: ['table_name', 'engine', 'row_count'],
      rows: tables.map(t => [t, 'InnoDB (MySQL Schema)', getTableRowsFromState(t, state).length]),
      rowCount: tables.length,
      executionTimeMs: Date.now() - start,
      source: 'local-cache'
    };
  }

  const descMatch = trimmed.match(/^(?:DESCRIBE|DESC|SHOW\s+COLUMNS\s+FROM)\s+[`"]?([a-zA-Z0-9_]+)[`"]?$/i);
  if (descMatch) {
    const tbl = descMatch[1].toLowerCase();
    const cols = TABLE_COLUMNS[tbl];
    if (!cols) throw new Error(`Unknown table '${tbl}'`);
    return {
      columns: ['Field', 'Table', 'Engine'],
      rows: cols.map(c => [c, tbl, 'InnoDB']),
      rowCount: cols.length,
      executionTimeMs: Date.now() - start,
      source: 'local-cache'
    };
  }

  const selectMatch = trimmed.match(/^SELECT\s+([\s\S]+?)\s+FROM\s+[`"]?([a-zA-Z0-9_]+)[`"]?(?:[\s\S]*?(?:GROUP\s+BY\s+([a-zA-Z0-9_]+)))?(?:[\s\S]*?(?:ORDER\s+BY\s+([a-zA-Z0-9_]+)(?:\s+(ASC|DESC))?))?(?:[\s\S]*?(?:LIMIT\s+(\d+)))?$/i);
  if (!selectMatch) {
    throw new Error('Connect your local MySQL server in Tab 3 to run advanced custom SQL queries.');
  }

  const [, rawCols, rawTbl, groupCol, orderCol, orderDir, limitStr] = selectMatch;
  const tbl = rawTbl.toLowerCase();
  if (!TABLE_COLUMNS[tbl]) {
    throw new Error(`Table '${tbl}' does not exist in schema '${safeDb}'`);
  }

  let data = getTableRowsFromState(tbl, state);

  // Basic GROUP BY support for preset summary queries
  if (groupCol) {
    const gKey = groupCol.trim();
    const groups = new Map();
    for (const row of data) {
      const k = row[gKey] ?? 'Unknown';
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(row);
    }
    const exprList = rawCols.split(',').map(s => s.trim());
    const outCols = [];
    const outRows = [];
    for (const expr of exprList) {
      const aliasMatch = expr.match(/\bAS\s+([a-zA-Z0-9_]+)$/i);
      outCols.push(aliasMatch ? aliasMatch[1] : expr);
    }
    for (const [k, grpRows] of groups.entries()) {
      const rowVals = exprList.map(expr => {
        const cleanExpr = expr.replace(/\bAS\s+[a-zA-Z0-9_]+$/i, '').trim();
        if (cleanExpr.toLowerCase() === gKey.toLowerCase()) return k;
        if (/^COUNT\(\*\)$/i.test(cleanExpr)) return grpRows.length;
        const sumMatch = cleanExpr.match(/^SUM\(([a-zA-Z0-9_]+)\)$/i);
        if (sumMatch) {
          return Number(grpRows.reduce((acc, r) => acc + (Number(r[sumMatch[1]]) || 0), 0).toFixed(2));
        }
        return grpRows[0]?.[cleanExpr] ?? null;
      });
      outRows.push(rowVals);
    }
    if (orderCol) {
      const idx = outCols.findIndex(c => c.toLowerCase() === orderCol.toLowerCase());
      if (idx >= 0) {
        const desc = (orderDir || 'ASC').toUpperCase() === 'DESC';
        outRows.sort((a, b) => {
          const av = a[idx], bv = b[idx];
          if (typeof av === 'number' && typeof bv === 'number') return desc ? bv - av : av - bv;
          return desc ? String(bv ?? '').localeCompare(String(av ?? '')) : String(av ?? '').localeCompare(String(bv ?? ''));
        });
      }
    }
    const limited = limitStr ? outRows.slice(0, Number(limitStr)) : outRows;
    return {
      columns: outCols,
      rows: limited,
      rowCount: limited.length,
      executionTimeMs: Date.now() - start,
      source: 'local-cache'
    };
  }

  // Standard SELECT
  if (orderCol) {
    const desc = (orderDir || 'ASC').toUpperCase() === 'DESC';
    data = [...data].sort((a, b) => {
      const av = a[orderCol], bv = b[orderCol];
      if (typeof av === 'number' && typeof bv === 'number') return desc ? bv - av : av - bv;
      return desc ? String(bv ?? '').localeCompare(String(av ?? '')) : String(av ?? '').localeCompare(String(bv ?? ''));
    });
  }
  if (limitStr) {
    data = data.slice(0, Number(limitStr));
  }

  const cols = rawCols.trim() === '*'
    ? TABLE_COLUMNS[tbl]
    : rawCols.split(',').map(c => c.trim().replace(/^[`"]|[`"]$/g, ''));

  const matrix = data.map(row => cols.map(c => row[c] ?? null));
  return {
    columns: cols,
    rows: matrix,
    rowCount: matrix.length,
    executionTimeMs: Date.now() - start,
    source: 'local-cache'
  };
}

/**
 * Returns local LAN IP addresses so multiple computers in the transport office
 * can access this server over Wi-Fi / Ethernet LAN.
 */
export function getOfflineServerLanInfo(port = 3000) {
  const nets = os.networkInterfaces();
  const lanUrls = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        lanUrls.push(`http://${net.address}:${port}`);
      }
    }
  }
  return {
    hostname: os.hostname(),
    port,
    localUrl: `http://localhost:${port}`,
    lanUrls: lanUrls.length > 0 ? lanUrls : [`http://192.168.1.100:${port}`]
  };
}
