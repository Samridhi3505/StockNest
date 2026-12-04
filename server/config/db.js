
const { DatabaseSync } = require("node:sqlite");
const path = require("path");
const fs = require("fs");

const databaseDirectory = path.join(__dirname, "..", "database");

if (!fs.existsSync(databaseDirectory)) {
  fs.mkdirSync(databaseDirectory, { recursive: true });
}

const dbPath = path.join(
  databaseDirectory,
  process.env.DB_NAME || "warehouse.db"
);

const db = new DatabaseSync(dbPath);

db.exec("PRAGMA foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(
      role IN ('admin', 'floor_manager', 'viewer')
    ),
    must_change_password INTEGER DEFAULT 0,
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS buildings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS floors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    building_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    FOREIGN KEY (building_id)
      REFERENCES buildings(id) ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS racks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    floor_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    FOREIGN KEY (floor_id)
      REFERENCES floors(id) ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS levels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rack_id INTEGER NOT NULL,
    level_number INTEGER NOT NULL,
    FOREIGN KEY (rack_id)
      REFERENCES racks(id) ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS columns_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    level_id INTEGER NOT NULL,
    column_code TEXT NOT NULL,
    FOREIGN KEY (level_id)
      REFERENCES levels(id) ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS boxes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    column_id INTEGER NOT NULL,
    item_name TEXT NOT NULL,
    size TEXT DEFAULT '',
    color TEXT DEFAULT '',
    quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (column_id)
      REFERENCES columns_data(id) ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS stock_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    box_id INTEGER,
    user_id INTEGER,
    action TEXT NOT NULL,
    before_data TEXT,
    after_data TEXT,
    changed_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (box_id)
      REFERENCES boxes(id) ON DELETE SET NULL,
    FOREIGN KEY (user_id)
      REFERENCES users(id) ON DELETE SET NULL
  );
`);
const adminCheck = db.prepare(`
  SELECT id, username, role
  FROM users
`).all();

console.log("DATABASE PATH:", dbPath);
console.log("REGISTERED USERS:", adminCheck);

console.log("SQLite database connected successfully!");

module.exports = db;
