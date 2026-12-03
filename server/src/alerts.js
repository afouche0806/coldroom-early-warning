import { db, getSettings, minutesAgoIso, nowIso } from './db.js';
import { sendAlert } from './notifier.js';

const CHECK_INTERVAL_MS = 30_000;

function sustainedHighMinutes(deviceId, threshold) {
  const rows = db.prepare(`
    SELECT temperature, createdAt FROM readings
    WHERE deviceId = ? AND createdAt >= ?
    ORDER BY id ASC
  `).all(deviceId, minutesAgoIso(60));

  let streakStart = null;
  for (const row of rows) {
    if (row.temperature > threshold) {
      if (!streakStart) streakStart = Date.parse(row.createdAt);
    } else {
      streakStart = null;
    }
  }

  return streakStart ? (Date.now() - streakStart) / 60_000 : 0;
}

export function evaluateDevice(deviceId) {
  const settings = getSettings();
  const last = db.prepare(`
    SELECT temperature, createdAt FROM readings
    WHERE deviceId = ? ORDER BY id DESC LIMIT 1
  `).get(deviceId);

  if (!last) {
    return { state: 'NO DATA', temperature: null, lastSeen: null, highForMinutes: 0, minutesSinceSeen: null };
  }

  const minutesSinceSeen = (Date.now() - Date.parse(last.createdAt)) / 60_000;
  const highForMinutes = sustainedHighMinutes(deviceId, settings.threshold);

  if (minutesSinceSeen > settings.offlineMinutes) {
    return { state: 'OFFLINE', temperature: last.temperature, lastSeen: last.createdAt, highForMinutes, minutesSinceSeen };
  }

  let state = 'OK';
  if (last.temperature > settings.threshold) {
    state = last.temperature >= settings.threshold + settings.criticalOffset ? 'CRITICAL' : 'WARNING';
  }

  return { state, temperature: last.temperature, lastSeen: last.createdAt, highForMinutes, minutesSinceSeen };
}

function findOpenAlert(deviceId, kind) {
  return db.prepare(`
    SELECT * FROM alerts
    WHERE deviceId = ? AND kind = ? AND status = 'open'
    ORDER BY id DESC LIMIT 1
  `).get(deviceId, kind);
}

function notify(alert, settings, force) {
  const notYet = alert.lastNotifiedAt
    ? Date.now() - Date.parse(alert.lastNotifiedAt) < settings.cooldownMinutes * 60_000
    : false;

  if (notYet && !force) return;

  sendAlert({
    title: alert.kind === 'power_failure' ? 'POWER FAILURE / DEVICE OFFLINE' : 'HIGH TEMPERATURE',
    message: alert.message,
    severity: alert.severity,
    tag: alert.kind
  });

  db.prepare('UPDATE alerts SET lastNotifiedAt = ? WHERE id = ?').run(nowIso(), alert.id);
}

function openOrUpdate(device, kind, severity, message, settings, force = false) {
  const open = findOpenAlert(device.id, kind);

  if (open) {
    const escalated = open.severity !== severity && severity === 'critical';
    if (open.message !== message || escalated) {
      db.prepare(`
        UPDATE alerts SET severity = ?, message = ?, updatedAt = ? WHERE id = ?
      `).run(severity, message, nowIso(), open.id);
      const updated = { ...open, severity, message };
      notify(updated, settings, force || escalated);
    }
    return;
  }

  const result = db.prepare(`
    INSERT INTO alerts
      (deviceId, kind, severity, message, status, createdAt, lastNotifiedAt)
    VALUES (?, ?, ?, ?, 'open', ?, ?)
  `).run(device.id, kind, severity, message, nowIso(), nowIso());

  notify({ id: Number(result.lastInsertRowid), kind, severity, message, lastNotifiedAt: null }, settings, true);
}

function resolve(device, kind, settings, resolutionMessage) {
  const open = findOpenAlert(device.id, kind);
  if (!open) return;

  db.prepare(`
    UPDATE alerts SET status = 'resolved', resolvedAt = ? WHERE id = ?
  `).run(nowIso(), open.id);

  sendAlert({
    title: 'Resolved: ' + (kind === 'power_failure' ? 'device back online' : 'temperature normal'),
    message: resolutionMessage,
    severity: 'resolved',
    tag: kind + '-resolved'
  });
}

function checkDevice(device, settings) {
  const evaluation = evaluateDevice(device.id);
  const name = device.name || device.id;
  const minutes = Math.floor(evaluation.minutesSinceSeen ?? 0);

  if (evaluation.state === 'OFFLINE') {
    openOrUpdate(
      device,
      'power_failure',
      'critical',
      `No signal from ${name} for ${minutes} minutes. Possible power failure or lost connection.`,
      settings
    );
    return;
  }

  if (evaluation.state === 'NO DATA') return;

  resolve(
    device,
    'power_failure',
    settings,
    `${name} is sending readings again. Last temperature: ${evaluation.temperature.toFixed(1)} °C.`
  );

  if (evaluation.highForMinutes >= settings.warningMinutes) {
    const severity = evaluation.temperature >= settings.threshold + settings.criticalOffset
      ? 'critical'
      : 'warning';
    openOrUpdate(
      device,
      'high_temp',
      severity,
      `${name}: ${evaluation.temperature.toFixed(1)} °C, above the ${settings.threshold} °C limit for ${Math.floor(evaluation.highForMinutes)} minutes.`,
      settings
    );
  } else {
    resolve(
      device,
      'high_temp',
      settings,
      `${name} is back below the ${settings.threshold} °C limit. Current: ${evaluation.temperature.toFixed(1)} °C.`
    );
  }
}

export function checkAlerts() {
  const settings = getSettings();
  for (const device of db.prepare('SELECT id, name FROM devices').all()) {
    try {
      checkDevice(device, settings);
    } catch (error) {
      console.warn(`Alert check failed for ${device.id}:`, error.message);
    }
  }

  db.prepare('DELETE FROM readings WHERE createdAt < ?').run(minutesAgoIso(7 * 24 * 60));
}

export function startAlertEngine() {
  checkAlerts();
  setInterval(checkAlerts, CHECK_INTERVAL_MS);
}
