import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { evaluateDevice, startAlertEngine } from './alerts.js';
import { db, getSettings, nowIso, updateSettings } from './db.js';
import { getVapidPublicKey, initPush, saveSubscription } from './notifier.js';
import { getTimeZone, isAlertWindowActive } from './schedule.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env') });

const app = express();
const port = Number(process.env.PORT || 3000);
const deviceToken = process.env.DEVICE_TOKEN || 'change-this-token';
const defaultDeviceId = process.env.DEVICE_ID || 'coldroom-1';

app.use(cors());
app.use(express.json({ limit: '32kb' }));

app.post('/api/readings', (req, res) => {
  const { deviceId, token, temperature } = req.body || {};

  if (token !== deviceToken) {
    return res.status(401).json({ error: 'Invalid device token' });
  }

  const temp = Number(temperature);
  if (!Number.isFinite(temp) || temp < -100 || temp > 200) {
    return res.status(400).json({ error: 'Invalid temperature' });
  }

  const id = String(deviceId || defaultDeviceId).slice(0, 64);
  const timestamp = nowIso();

  db.prepare(`
    INSERT OR IGNORE INTO devices (id, name, createdAt) VALUES (?, ?, ?)
  `).run(id, process.env.DEVICE_NAME || id, timestamp);

  db.prepare(`
    INSERT INTO readings (deviceId, temperature, createdAt) VALUES (?, ?, ?)
  `).run(id, temp, timestamp);

  res.json({ ok: true, timestamp });
});

app.get('/api/status', (_req, res) => {
  const device = db.prepare('SELECT id, name FROM devices ORDER BY createdAt ASC LIMIT 1').get()
    || { id: defaultDeviceId, name: defaultDeviceId };

  const openAlerts = Number(db.prepare(`
    SELECT COUNT(*) AS count FROM alerts WHERE status = 'open'
  `).get().count);

  const settings = getSettings();

  res.json({
    device: { id: device.id, name: device.name, ...evaluateDevice(device.id) },
    settings,
    alertsActive: isAlertWindowActive(settings),
    timeZone: getTimeZone(),
    openAlerts,
    serverTime: nowIso()
  });
});

app.get('/api/alerts', (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const alerts = db.prepare('SELECT * FROM alerts ORDER BY id DESC LIMIT ?').all(limit);
  res.json({ alerts });
});

app.get('/api/settings', (_req, res) => {
  res.json(getSettings());
});

app.put('/api/settings', (req, res) => {
  try {
    res.json(updateSettings(req.body || {}));
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/push/vapidKey', (_req, res) => {
  res.json({ publicKey: getVapidPublicKey() });
});

app.post('/api/push/subscribe', (req, res) => {
  try {
    saveSubscription(req.body?.subscription);
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

const webDist = path.resolve(import.meta.dirname, '..', '..', 'web', 'dist');
if (fs.existsSync(webDist)) {
  app.use(express.static(webDist));
  app.get('*', (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
}

initPush();
startAlertEngine();

app.listen(port, '0.0.0.0', () => {
  console.log(`Coldroom warning server listening on http://0.0.0.0:${port}`);
});
