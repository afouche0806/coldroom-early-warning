import nodemailer from 'nodemailer';
import webpush from 'web-push';
import { db, getConfig, getSettings, setConfig } from './db.js';
import { isAlertWindowActive } from './schedule.js';

const subject = process.env.VAPID_SUBJECT || 'mailto:admin@example.com';

let transporter = null;
if (process.env.SMTP_HOST) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined
  });
}

export function initPush() {
  let publicKey = getConfig('vapidPublic');
  let privateKey = getConfig('vapidPrivate');

  if (!publicKey || !privateKey) {
    const keys = webpush.generateVAPIDKeys();
    publicKey = keys.publicKey;
    privateKey = keys.privateKey;
    setConfig('vapidPublic', publicKey);
    setConfig('vapidPrivate', privateKey);
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  return publicKey;
}

export function getVapidPublicKey() {
  return getConfig('vapidPublic') || initPush();
}

export function saveSubscription(subscription) {
  if (!subscription || !subscription.endpoint) throw new Error('invalid subscription');
  db.prepare(`
    INSERT OR IGNORE INTO push_subscriptions (subscription, createdAt)
    VALUES (?, ?)
  `).run(JSON.stringify(subscription), new Date().toISOString());
}

export function sendAlert({ title, message, severity, tag, force = false }) {
  const settings = getSettings();

  if (!force && !isAlertWindowActive(settings)) return;

  if (transporter && settings.emails.trim()) {
    const to = settings.emails.split(/[\s,;]+/).filter(Boolean).join(', ');
    const text = `[${severity.toUpperCase()}] ${title}\n\n${message}\n\nTime: ${new Date().toISOString()}`;
    transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER || 'coldroom@example.com',
      to,
      subject: `[Coldroom ${severity.toUpperCase()}] ${title}`,
      text
    }).catch((error) => console.warn('Email alert failed:', error.message));
  }

  const payload = JSON.stringify({ title, message, severity, tag });
  const subscriptions = db.prepare('SELECT id, subscription FROM push_subscriptions').all();

  for (const row of subscriptions) {
    webpush.sendNotification(JSON.parse(row.subscription), payload)
      .catch((error) => {
        if (error.statusCode === 404 || error.statusCode === 410) {
          db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(row.id);
        } else {
          console.warn('Push alert failed:', error.message);
        }
      });
  }
}
