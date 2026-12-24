const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const { put, head } = require('@vercel/blob');

const USE_BLOB = !!(process.env.VERCEL && process.env.BLOB_READ_WRITE_TOKEN);
const DATA_DIR = process.env.VERCEL ? '/tmp' : path.join(__dirname, '..', 'data');
try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (e) {}
const DB_PATH = path.join(DATA_DIR, 'site.db');
const BLOB_KEY = 'site.db';

let db = null;
let remoteStamp = '';
let lastCheckAt = 0;
let syncChain = Promise.resolve();

function token() { return process.env.BLOB_READ_WRITE_TOKEN; }
function openDb() { if (!db) db = new sqlite3.Database(DB_PATH); }
function closeDb() {
  if (!db) return Promise.resolve();
  const old = db;
  db = null;
  return new Promise((resolve) => old.close(() => resolve()));
}

async function headDb() {
  try { return await head(BLOB_KEY, { token: token() }); }
  catch (e) {
    if (e && (e.status === 404 || /404|not found/i.test(e.message))) return null;
    throw e;
  }
}

async function pullDb(force = false) {
  if (!USE_BLOB) { openDb(); return; }
  if (!force && Date.now() - lastCheckAt < 1200) return;
  lastCheckAt = Date.now();
  const info = await headDb();
  if (!info) { openDb(); return; }
  const stamp = String(new Date(info.uploadedAt).getTime());
  if (stamp === remoteStamp && db) return;
  const r = await fetch(info.url);
  if (!r.ok) throw new Error('Blob DB download failed: ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  syncChain = syncChain.then(async () => {
    await closeDb();
    fs.writeFileSync(DB_PATH, buf);
    openDb();
    remoteStamp = stamp;
  });
  await syncChain;
}

async function pushDb() {
  if (!USE_BLOB) return;
  syncChain = syncChain.then(async () => {
    if (!db) openDb();
    // ensure all pending SQLite writes are flushed to the file
    await new Promise((resolve, reject) => db.get('SELECT 1', (err) => err ? reject(err) : resolve()));
    const buf = fs.readFileSync(DB_PATH);
    await put(BLOB_KEY, buf, {
      token: token(),
      access: 'public',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/x-sqlite3'
    });
    const info = await headDb();
    if (info) remoteStamp = String(new Date(info.uploadedAt).getTime());
    lastCheckAt = Date.now();
  });
  return syncChain;
}

function run(sql, params = []) {
  return pullDb().then(() => new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      pushDb().then(() => resolve(this), reject);
    });
  }));
}
function get(sql, params = []) {
  return pullDb().then(() => new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  }));
}
function all(sql, params = []) {
  return pullDb().then(() => new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  }));
}

async function initDb() {
  if (USE_BLOB) await pullDb(true);
  else openDb();
  await run(`CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    character_name TEXT NOT NULL,
    kick TEXT,
    discord TEXT,
    discord_id TEXT,
    image TEXT,
    bio TEXT,
    wave TEXT,
    outfit TEXT,
    rank TEXT DEFAULT 'member',
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);
  // migration for existing DBs
  try { await run("ALTER TABLE members ADD COLUMN rank TEXT DEFAULT 'member'"); } catch (e) { /* exists */ }
  try { await run("ALTER TABLE members ADD COLUMN discord_id TEXT"); } catch (e) { /* exists */ }
  try { await run("ALTER TABLE members ADD COLUMN wave TEXT"); } catch (e) { /* exists */ }
  try { await run("ALTER TABLE members ADD COLUMN outfit TEXT"); } catch (e) { /* exists */ }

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
    ['hero_subtitle', '\u0627\u0644\u0642\u0648\u0629 \u2022 \u0627\u0644\u0648\u0644\u0627\u0621 \u2022 \u0627\u0644\u0647\u064A\u0628\u0629'],
    ['hero_subtitle_en', 'Power \u2022 Loyalty \u2022 Prestige'],
    ['discord_invite', ''],
    ['server_name', 'Outlaw']
  ];
  for (const [key, value] of defaults) {
    await run('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', [key, value]);
  }
  await run(`UPDATE settings SET value = REPLACE(value, 'OL-OZ', '#WeAreOz') WHERE key IN ('about', 'about_en', 'gang_name', 'gang_tag', 'hero_title') AND value LIKE '%OL-OZ%'`);
  const rows = await all('SELECT key, value FROM settings');
  for (const r of rows) {
    const oldVal = String(r.value || '');
    let val = oldVal.replace(/FiveM/gi, 'Outlaw').replace(/\u0641\u0627\u064A\u0641\s*[\u0625\u0627]?\u0645/g, '\u0627\u0644\u0623\u0648\u062A \u0644\u0627\u0648');
    if (r.key === 'server_name' && (/FiveM|\u0641\u0627\u064A\u0641|OL-OZ|Outlaw|\u0627\u0644\u0623\u0648\u062A \u0644\u0627\u0648/i.test(oldVal) || !oldVal.trim())) val = 'Outlaw';
    if (val !== oldVal) await setSetting(r.key, val);
  }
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

module.exports = { run, get, all, initDb, getSettings, setSetting, syncDb: pullDb, pushDb, DB_PATH, DATA_DIR, USE_BLOB };
