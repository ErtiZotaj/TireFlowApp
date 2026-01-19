const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

let pool;
let schemaEnsured = false;

async function initDb() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || 'root',
      database: process.env.DB_NAME || 'tireflow',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });
  }

  if (!schemaEnsured && (process.env.AUTO_MIGRATE || '1') === '1') {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');
    // mysql2 doesn't support multiple statements unless enabled. We'll split crudely by ;\n
    const statements = sql
      .split(/;\s*\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    const conn = await pool.getConnection();
    try {
      for (const stmt of statements) {
        await conn.query(stmt);
      }
      schemaEnsured = true;
    } finally {
      conn.release();
    }
  }

  return pool;
}

module.exports = { initDb };
