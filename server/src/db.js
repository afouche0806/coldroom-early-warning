import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dataDir = process.env.DATA_DIR || path.resolve(import.meta.dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(path.join(dataDir, 'coldroom.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS devices (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    deviceId TEXT NOT NULL,
    temperature REAL NOT NULL,
    createdAt TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_readings_device_time ON readings(deviceId, createdAt);

  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    threshold REAL NOT NULL,
    criticalOffset REAL NOT NULL,
    warningMinutes INTEGER NOT NULL,
    offlineMinutes INTEGER NOT NULL,
    cooldownMinutes INTEGER NOT NULL,
    emails TEXT NOT NULL,
    scheduleEnabled INTEGER NOT NULL DEFAULT 1,
    weekdayStart TEXT NOT NULL DEFAULT '18:00',
    weekdayEnd TEXT NOT NULL DEFAULT '08:00',
    saturdayAllDay INTEGER NOT NULL DEFAULT 1,
    sundayAllDay INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    deviceId TEXT NOT NULL,
    kind TEXT NOT NULL,
    severity TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    updatedAt TEXT,
    resolvedAt TEXT,
    lastNotifiedAt TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_alerts_open ON alerts(deviceId, kind, status);

  CREATE TABLE IF NOT EXISTS config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS push_subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subscription TEXT NOT NULL UNIQUE,
    createdAt TEXT NOT NULL
  );
`);

const existingColumns = new Set(db.prepare('PRAGMA table_info(settings)').all().map((column) => column.name));
for (const [name, definition] of [
  ['scheduleEnabled', 'INTEGER NOT NULL DEFAULT 1'],
  ['weekdayStart', "TEXT NOT NULL DEFAULT '18:00'"],
  ['weekdayEnd', "TEXT NOT NULL DEFAULT '08:00'"],
  ['saturdayAllDay', 'INTEGER NOT NULL DEFAULT 1'],
  ['sundayAllDay', 'INTEGER NOT NULL DEFAULT 1']
]) {
  if (!existingColumns.has(name)) {
    db.exec(`ALTER TABLE settings ADD COLUMN ${name} ${definition}`);
  }
}

db.prepare(`
  INSERT OR IGNORE INTO settings
    (id, threshold, criticalOffset, warningMinutes, offlineMinutes, cooldownMinutes, emails,
     scheduleEnabled, weekdayStart, weekdayEnd, saturdayAllDay, sundayAllDay)
  VALUES (1, -18, 2, 5, 5, 30, '', 1, '18:00', '08:00', 1, 1)
`).run();

const NUMBER_KEYS = [
  'threshold',
  'criticalOffset',
  'warningMinutes',
  'offlineMinutes',
  'cooldownMinutes'
];
const BOOLEAN_KEYS = ['scheduleEnabled', 'saturdayAllDay', 'sundayAllDay'];
const TIME_KEYS = ['weekdayStart', 'weekdayEnd'];
const SETTING_KEYS = [...NUMBER_KEYS, ...BOOLEAN_KEYS, ...TIME_KEYS, 'emails'];

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

function asDbValue(value) {
  return typeof value === 'boolean' ? (value ? 1 : 0) : value;
}

export function getSettings() {
  const row = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  return {
    ...row,
    scheduleEnabled: Boolean(row.scheduleEnabled),
    saturdayAllDay: Boolean(row.saturdayAllDay),
    sundayAllDay: Boolean(row.sundayAllDay)
  };
}

export function updateSettings(input) {
  const next = { ...getSettings() };

  for (const key of SETTING_KEYS) {
    if (!(key in input)) continue;

    if (key === 'emails') {
      next.emails = String(input.emails || '');
    } else if (BOOLEAN_KEYS.includes(key)) {
      next[key] = Boolean(input[key]);
    } else if (TIME_KEYS.includes(key)) {
      const value = String(input[key]);
      if (!timePattern.test(value)) throw new Error(`${key} must be in HH:MM format`);
      next[key] = value;
    } else {
      const value = Number(input[key]);
      if (!Number.isFinite(value)) throw new Error(`${key} must be a number`);
      next[key] = value;
    }
  }

  next.warningMinutes = Math.max(1, Math.min(120, Math.round(next.warningMinutes)));
  next.offlineMinutes = Math.max(1, Math.min(1440, Math.round(next.offlineMinutes)));
  next.cooldownMinutes = Math.max(1, Math.min(1440, Math.round(next.cooldownMinutes)));
  next.criticalOffset = Math.max(0, next.criticalOffset);

  db.prepare(`
    UPDATE settings SET
      threshold = ?, criticalOffset = ?, warningMinutes = ?,
      offlineMinutes = ?, cooldownMinutes = ?, emails = ?,
      scheduleEnabled = ?, weekdayStart = ?, weekdayEnd = ?,
      saturdayAllDay = ?, sundayAllDay = ?
    WHERE id = 1
  `).run(
    next.threshold,
    next.criticalOffset,
    next.warningMinutes,
    next.offlineMinutes,
    next.cooldownMinutes,
    next.emails,
    asDbValue(next.scheduleEnabled),
    next.weekdayStart,
    next.weekdayEnd,
    asDbValue(next.saturdayAllDay),
    asDbValue(next.sundayAllDay)
  );

  return getSettings();
}

export function getConfig(key) {
  return db.prepare('SELECT value FROM config WHERE key = ?').get(key)?.value;
}

export function setConfig(key, value) {
  db.prepare(`
    INSERT INTO config (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, value);
}

export function nowIso() {
  return new Date().toISOString();
}

export function minutesAgoIso(minutes) {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}
