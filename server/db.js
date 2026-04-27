import mysql from "mysql2/promise";

let pool = null;

export function getPool() {
  if (!pool) {
    const host = process.env.DB_HOST || "localhost";
    const port = parseInt(process.env.DB_PORT || "3306", 10);
    const user = process.env.DB_USER || "root";
    const password = process.env.DB_PASSWORD || "";
    const database = process.env.DB_NAME || "flatnas";

    pool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });
  }
  return pool;
}

export async function initDatabase() {
  const dbConfigured = process.env.DB_HOST && process.env.DB_NAME;

  if (!dbConfigured) {
    console.log("[DB] TiDB not configured, skipping database initialization");
    return;
  }

  try {
    const pool = getPool();

    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        username VARCHAR(64) PRIMARY KEY,
        data JSON NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS system_config (
        id INT PRIMARY KEY DEFAULT 1,
        config JSON NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS visitor_stats (
        id INT PRIMARY KEY AUTO_INCREMENT,
        stats JSON NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS amap_stats (
        id INT PRIMARY KEY AUTO_INCREMENT,
        stats JSON NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS config_versions (
        id VARCHAR(255) PRIMARY KEY,
        label VARCHAR(255),
        data JSON NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log("[DB] Database tables initialized");
  } catch (err) {
    console.error("[DB] Failed to initialize database:", err.message);
  }
}

export async function upsertUser(username, data) {
  if (!process.env.DB_HOST) return;

  try {
    const pool = getPool();
    const jsonData = JSON.stringify(data);
    await pool.query(
      `INSERT INTO users (username, data) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE data = ?, updated_at = CURRENT_TIMESTAMP`,
      [username, jsonData, jsonData],
    );
  } catch (err) {
    console.error(`[DB] Failed to upsert user ${username}:`, err.message);
  }
}

export async function getUserFromDB(username) {
  if (!process.env.DB_HOST) return null;

  try {
    const pool = getPool();
    const [rows] = await pool.query("SELECT data FROM users WHERE username = ?", [username]);
    if (rows.length > 0) {
      return JSON.parse(rows[0].data);
    }
  } catch (err) {
    console.error(`[DB] Failed to get user ${username}:`, err.message);
  }
  return null;
}

export async function upsertSystemConfig(config) {
  if (!process.env.DB_HOST) return;

  try {
    const pool = getPool();
    const jsonConfig = JSON.stringify(config);
    await pool.query(
      `INSERT INTO system_config (id, config) VALUES (1, ?)
       ON DUPLICATE KEY UPDATE config = ?, updated_at = CURRENT_TIMESTAMP`,
      [jsonConfig, jsonConfig],
    );
  } catch (err) {
    console.error("[DB] Failed to upsert system config:", err.message);
  }
}

export async function getSystemConfigFromDB() {
  if (!process.env.DB_HOST) return null;

  try {
    const pool = getPool();
    const [rows] = await pool.query("SELECT config FROM system_config WHERE id = 1");
    if (rows.length > 0) {
      return JSON.parse(rows[0].config);
    }
  } catch (err) {
    console.error("[DB] Failed to get system config:", err.message);
  }
  return null;
}

export async function upsertVisitorStats(stats) {
  if (!process.env.DB_HOST) return;

  try {
    const pool = getPool();
    const jsonStats = JSON.stringify(stats);
    await pool.query("INSERT INTO visitor_stats (stats) VALUES (?)", [jsonStats]);
  } catch (err) {
    console.error("[DB] Failed to upsert visitor stats:", err.message);
  }
}

export async function upsertAmapStats(stats) {
  if (!process.env.DB_HOST) return;

  try {
    const pool = getPool();
    const jsonStats = JSON.stringify(stats);
    await pool.query("INSERT INTO amap_stats (stats) VALUES (?)", [jsonStats]);
  } catch (err) {
    console.error("[DB] Failed to upsert amap stats:", err.message);
  }
}

export async function upsertConfigVersion(id, label, data) {
  if (!process.env.DB_HOST) return;

  try {
    const pool = getPool();
    const jsonData = JSON.stringify(data);
    await pool.query(
      `INSERT INTO config_versions (id, label, data) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE label = ?, data = ?, created_at = CURRENT_TIMESTAMP`,
      [id, label, jsonData, label, jsonData],
    );
  } catch (err) {
    console.error(`[DB] Failed to upsert config version ${id}:`, err.message);
  }
}

export async function deleteConfigVersion(id) {
  if (!process.env.DB_HOST) return;

  try {
    const pool = getPool();
    await pool.query("DELETE FROM config_versions WHERE id = ?", [id]);
  } catch (err) {
    console.error(`[DB] Failed to delete config version ${id}:`, err.message);
  }
}

export async function getAllUsersFromDB() {
  if (!process.env.DB_HOST) return [];

  try {
    const pool = getPool();
    const [rows] = await pool.query("SELECT username FROM users");
    return rows.map((r) => r.username);
  } catch (err) {
    console.error("[DB] Failed to get all users:", err.message);
  }
  return [];
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
