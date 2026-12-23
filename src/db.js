const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const DATA_DIR = process.env.VERCEL ? '/tmp' : path.join(__dirname, '..', 'data');
const fs = require('fs');
try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (e) {}
const DB_PATH = path.join(DATA_DIR, 'site.db');
const db = new sqlite3.Database(DB_PATH);

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}
function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });
}
function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });
}

async function initDb() {
  await run(`CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    character_name TEXT NOT NULL,
    kick TEXT,
    discord TEXT,
    image TEXT,
    bio TEXT,
    rank TEXT DEFAULT 'member',
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);
  // migration for existing DBs
  try { await run("ALTER TABLE members ADD COLUMN rank TEXT DEFAULT 'member'"); } catch (e) { /* exists */ }

  await run(`CREATE TABLE IF NOT EXISTS gallery (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    image TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);
  await run(`CREATE TABLE IF NOT EXISTS streams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    kick_username TEXT NOT NULL,
    image TEXT,
    is_featured INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);
  await run(`CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  )`);
  const defaults = [
    ['gang_name', process.env.GANG_NAME || '#WeAreOz'],
    ['gang_tag', '#WeAreOz'],
    ['about', '\u0639\u0635\u0627\u0628\u0629 #WeAreOz \u0641\u064A \u0639\u0627\u0644\u0645 \u0627\u0644\u0623\u0648\u062A \u0644\u0627\u0648. \u0646\u062E\u0648\u0636 \u0627\u0644\u0645\u062A\u0639\u0629 \u0648\u0627\u0644\u0647\u064A\u0628\u0629 \u0628\u0623\u0633\u0644\u0648\u0628\u0646\u0627 \u0627\u0644\u062E\u0627\u0635 \u0648\u0646\u062B\u0628\u062A \u0627\u0633\u0645\u0646\u0627 \u0641\u064A \u0627\u0644\u0645\u062F\u064A\u0646\u0629.'],
    ['about_en', '#WeAreOz is an Outlaw gang. We bring power, loyalty, and style to the city and make our name known.'],
    ['hero_title', '#WeAreOz'],
    ['hero_subtitle', 'القوة • الولاء • الهيبة'],
    ['hero_subtitle_en', 'Power • Loyalty • Prestige'],
    ['discord_invite', ''],
    ['server_name', 'Outlaw']
  ];
  for (const [key, value] of defaults) {
    await run('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', [key, value]);
  }
  await run(`UPDATE settings SET value = REPLACE(value, 'OL-OZ', '#WeAreOz') WHERE key IN ('about', 'about_en', 'gang_name', 'gang_tag', 'hero_title') AND value LIKE '%OL-OZ%'`);
  await run(`UPDATE settings SET value = REPLACE(value, '\u0641\u0627\u064A\u0641 \u0625\u0645', '\u0627\u0644\u0623\u0648\u062A \u0644\u0627\u0648') WHERE value LIKE '%\u0641\u0627\u064A\u0641 \u0625\u0645%'`);
  await run(`UPDATE settings SET value = REPLACE(value, '\u0641\u0627\u064A\u0641 \u0625\u0645', '\u0627\u0644\u0623\u0648\u062A \u0644\u0627\u0648') WHERE value LIKE '%\u0641\u0627\u064A\u0641 \u0625\u0645%'`);
}

async function getSettings() {
  const rows = await all('SELECT key, value FROM settings');
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

async function setSetting(key, value) {
  await run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [key, value]);
}

module.exports = { db, run, get, all, initDb, getSettings, setSetting, DB_PATH, DATA_DIR };
