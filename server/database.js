const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

const directory = path.join(__dirname, "..", "database");
fs.mkdirSync(directory, { recursive: true });
const db = new sqlite3.Database(path.join(directory, "bloom.sqlite"));

db.serialize(() => {
  db.run("PRAGMA foreign_keys = ON");
});

function initialize() {
  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);
    db.run(`CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      task_date TEXT NOT NULL,
      due_time TEXT DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('High','Medium','Low')),
      category TEXT NOT NULL DEFAULT 'Personal' CHECK(category IN ('Work','Learning','Personal','Health','Shopping','Other')),
      is_completed INTEGER NOT NULL DEFAULT 0 CHECK(is_completed IN (0,1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )`);
    db.run("CREATE INDEX IF NOT EXISTS idx_tasks_user_date ON tasks(user_id, task_date)");
    db.run("CREATE INDEX IF NOT EXISTS idx_tasks_user_completed ON tasks(user_id, is_completed)");
  });
}

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}
function get(sql, params = []) {
  return new Promise((resolve, reject) => db.get(sql, params, (err, row) => err ? reject(err) : resolve(row)));
}
function all(sql, params = []) {
  return new Promise((resolve, reject) => db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows)));
}
module.exports = { db, initialize, run, get, all };
