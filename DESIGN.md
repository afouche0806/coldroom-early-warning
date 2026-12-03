# Coldroom Early Warning System — Design

Goal (Phase 1): a simple system that warns the client when

1. the coldroom temperature goes above a set temperature, or
2. the monitoring device goes silent (most likely a power failure).

**Use case:** the shop is unattended at night and on weekends. Notifications are only sent during those closed hours; readings are recorded all the time.

Nothing else in Phase 1. Extra features come later, only after the basics work well.

---

## 1. System overview

```
  [ESP32 + DS18B20 sensor]  --- WiFi --->  [Node.js server + SQLite]
        in the coldroom                     |
                                            +--> Web dashboard (browser / PWA on phone)
                                            +--> Push notification (phone)
                                            +--> Email
```

### So simple because

- The device only **sends temperature** every 2 minutes. It does not make decisions.
- The **server** makes all the decisions (rules below).
- The dashboard, phone app and push all read from the same server.

---

## 2. Hardware (one box per coldroom)

| Part | Why | Approx. cost |
|---|---|---|
| ESP32 dev board | WiFi + small + cheap | ~$5 |
| DS18B20 waterproof temperature sensor | −55…+125 °C, digital, 1-Wire | ~$3 |
| 4.7 kΩ resistor | pull-up for the sensor | <$1 |
| 5V USB power supply | powers the ESP32 from mains | ~$5 |

Wiring: DS18B20 `VCC → 3V3`, `GND → GND`, `DATA → GPIO4` with 4.7 kΩ between DATA and 3V3.

### Connectivity advice

Start with **WiFi**. It is the cheapest and simplest.

If a coldroom site has no reliable internet, replace the board with an **ESP32 + 4G module** (A7670 / SIM7600) and a local UAE SIM. The server code does not change — only the device sends its data over mobile data.

**Power failure detection (important idea):** in Phase 1 there is *no* extra power sensor and *no* battery. If mains power fails, the device stops sending. The server notices the missing heartbeats and raises "POWER FAILURE / device offline". This works even if the site router also dies.

Phase 2 can add a cheap NO/NC mains relay (or optocoupler detector) plus a **small 5000 mAh power bank (recommended)**. The reserve power only needs to last long enough to send one message; the power bank also keeps the device reporting for many hours. Without any reserve power, the relay cannot report "power off" — the device dies with the mains — so the Phase 1 heartbeat rule remains the detection method. See [HARDWARE.md](HARDWARE.md).

---

## 3. Software pieces

| Folder | What it is | Stack |
|---|---|---|
| `server/` | API + alert engine + database | Node.js, Express, SQLite (`node:sqlite`, no native build), Nodemailer, web-push |
| `web/` | Dashboard + phone app | React 18, Vite, TypeScript, Tailwind, lucide-react, installable PWA |
| `device/` | ESP32 firmware | Arduino `.ino` + `config.h` |

A **PWA** means one codebase gives both answers from the earlier question: open in a mobile browser, "Add to Home screen" gives an app icon, and push notifications work on Android.

---

## 4. Alert rules (Phase 1)

Settings are editable in the dashboard. Defaults:

| Setting | Default | Meaning |
|---|---|---|
| `threshold` | −18 °C | warning temperature |
| `criticalOffset` | 2 °C | critical at −16 °C |
| `warningMinutes` | 5 | temp must stay high for 5 min before alert |
| `offlineMinutes` | 5 | no signal for 5 min = power failure alert |
| `cooldownMinutes` | 30 | minimum time between repeat alerts |
| `emails` | — | email addresses for alerts |
| `scheduleEnabled` | true | only send notifications when the shop is closed |
| `weekdayStart` / `weekdayEnd` | 18:00 / 08:00 | weekday night window (Asia/Dubai) |
| `saturdayAllDay` / `sundayAllDay` | true / true | UAE weekend |

Behaviour:

- Temp above `threshold` for `warningMinutes` → **WARNING** (dashboard always; push + email only inside the closed-hours schedule).
- Temp above `threshold + criticalOffset` → **CRITICAL**.
- No heartbeat for `offlineMinutes` → **POWER FAILURE / OFFLINE** alert.
- When temp drops back below the threshold, or the device comes back → alert becomes **RESOLVED**; a resolved notification is sent only if the schedule is active.
- Alerts are never repeated more often than `cooldownMinutes`.
- The closed-hours window is evaluated in `Asia/Dubai`. It handles a night window crossing midnight (18:00 → 08:00). Readings are always recorded; only notifications are silenced while staff are present.

The 5-minute delay stops false alarms from short door openings or defrost.

Each client sets their own temperature trigger in the dashboard (quick-edit on the status card or the Alert settings panel). No firmware change is needed for a different client — the device only reports temperature; the server holds the rules.

---

## 5. API (simple REST)

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/readings` | device sends `{ deviceId, token, temperature }` |
| `GET` | `/api/status` | current temp, state, last seen |
| `GET` | `/api/alerts?limit=50` | alert history |
| `GET/PUT` | `/api/settings` | read / change alert settings |
| `GET` | `/api/push/vapidKey` | key for push subscription |
| `POST` | `/api/push/subscribe` | save phone push subscription |

In production the server also serves the built `web/dist` folder, so one URL serves everything.

---

## 6. Run locally

```bash
npm install
npm run dev:server     # API on http://localhost:3000
npm run dev:web        # dashboard on http://localhost:5173
```

Deploy: build with `npm run build`, put behind **HTTPS** (required by browser push + PWA), set env vars:

```
PORT=3000
DEVICE_TOKEN=change-this-token
SMTP_HOST=... SMTP_PORT=587 SMTP_USER=... SMTP_PASS=... SMTP_FROM=...
```

VAPID keys for push are generated once and stored in the SQLite database automatically.

---

## 7. Phase 2 (later, after basics work)

- Battery backup + mains sensor → explicit "power failed / restored" messages.
- 4G fallback for sites without WiFi.
- Multiple coldrooms in one dashboard.
- Simple temperature chart + CSV export.
- WhatsApp / SMS alerts.
- User logins and client-specific views.
- Defrost-aware rules and sensor calibration.

---

## 8. Security basics

- Device must send the correct `DEVICE_TOKEN` to post readings.
- Dashboard is read-only except settings; add login before exposing to real clients.
- Use HTTPS so push, PWA and device data are encrypted.
