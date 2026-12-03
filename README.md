# Coldroom Early Warning System

A small system that warns a client when a coldroom gets too warm or when the monitor stops sending data (most likely a power failure).

This system is for **when the shop is closed** — at night and on weekends, when nobody is there. During opening hours the staff can see the coldroom themselves, so notifications are silenced.

Phase 1 does only two things: **high temperature** warning and **power failure / offline** warning. See [Upgrade.md](Upgrade.md) for what comes later.

## How it works

```
ESP32 + DS18B20 sensor  --WiFi-->  Node.js server + SQLite
                                     |
                                     +--> Web dashboard (PC / phone browser / PWA)
                                     +--> Push notification on the phone
                                     +--> Email
```

1. The ESP32 reads the temperature every **2 minutes** and sends it to the server (`POST /api/readings`).
2. The server stores the reading. It does not trust the device to make decisions.
3. Every **30 seconds** the server checks its rules:
   - temperature above the set limit for **5 minutes** → WARNING
   - temperature 2 °C above the limit → CRITICAL
   - no reading for **5 minutes** → POWER FAILURE / OFFLINE
4. Alerts are recorded in the dashboard at any time. **Push and email are only sent during the closed-hours schedule** (weekday nights and UAE weekend by default), so staff are not disturbed while the shop is open. The dashboard shows `Alerts on` or `Silenced`.
5. When the temperature recovers or the device comes back, the alert is marked RESOLVED; a "resolved" notification is sent only if the schedule is active.
6. Repeat alerts are limited to once per **30 minutes** (cooldown) so the client is not spammed.

The 5-minute delay prevents false alarms from a door opening or a defrost cycle.

## What is in this repo

| Folder / file | What it is |
|---|---|
| `server/` | API, database and alert engine (Node.js, Express, SQLite) |
| `web/` | React dashboard, installable as a PWA on Android |
| `device/` | ESP32 Arduino sketch and config |
| `DESIGN.md` | Full design and alert rules |
| `HARDWARE.md` | Copy-paste hardware shopping list and wiring |
| `Upgrade.md` | Upgrade ideas for later |

## Installation

You need **Node.js 20 or newer** (Node 24 recommended) and npm.

```bash
npm install
```

### Run in development

Open two terminals in the project root:

```bash
npm run dev:server     # API on http://localhost:3000
npm run dev:web        # dashboard on http://localhost:5173
```

Then open `http://localhost:5173`. The web dev server forwards `/api` calls to port 3000.

### Run in production (one server, one URL)

```bash
npm run build          # builds web/ into web/dist
npm start              # serves API + dashboard on port 3000
```

Open `http://<server-ip>:3000`.

For phone push notifications and PWA install, put the server behind **HTTPS** (reverse proxy such as Nginx + Let's Encrypt, or a tunnel like Cloudflare). `localhost` is allowed during development.

### Server settings (`server/.env`)

Create `server/.env`:

```
PORT=3000
DEVICE_TOKEN=change-this-token
DEVICE_ID=coldroom-1
DEVICE_NAME=Coldroom 1

SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-user
SMTP_PASS=your-password
SMTP_FROM=coldroom@example.com
```

- `DEVICE_TOKEN` must match the token in the ESP32 config.
- Email alerts only work when SMTP is set **and** email addresses are entered in the dashboard settings.
- VAPID keys for push are generated automatically and stored in `server/data/coldroom.db`.
- The database file is created at `server/data/coldroom.db`. Set `DATA_DIR` to move it.

If `VITE_API_URL` is set when building the web app, the dashboard will call that address instead of `/api` (useful when the API is on a different domain).

## Device setup (ESP32)

1. Buy the parts in [HARDWARE.md](HARDWARE.md) and wire the sensor to **GPIO 4** with a 4.7 kΩ pull-up resistor.
2. Install the Arduino IDE, add the **ESP32** board package, and install libraries **OneWire** and **DallasTemperature** (by Miles Burton).
3. Copy `device/config.example.h` to `device/config.h`. Edit it:

```
#define WIFI_SSID "YourWiFiName"
#define WIFI_PASSWORD "YourWiFiPassword"
#define SERVER_URL "http://192.168.1.10:3000"
#define DEVICE_ID "coldroom-1"
#define DEVICE_TOKEN "change-this-token"
```

`SERVER_URL` is the server address the ESP32 can reach on the site network. Use `https://...` once the server has a real certificate.

4. Open `device/coldroom_monitor.ino`, select your ESP32 board and port, and upload.
5. Open the Serial Monitor at 115200 baud. You should see the temperature and `HTTP 200 -> {"ok":true,...}` every 2 minutes.
6. The built-in LED blinks once per successful send, three times if sending failed, four times if the sensor read failed.

`config.h` is ignored by git so your WiFi password and token are not committed.

## Testing without hardware

For a test, turn the closed-hours schedule off first (in the dashboard) or the notifications will be silenced during shop hours:

```bash
curl -X PUT http://localhost:3000/api/settings \
  -H 'Content-Type: application/json' \
  -d '{"scheduleEnabled":false}'
```

Set fast rules next:

```bash
curl -X PUT http://localhost:3000/api/settings \
  -H 'Content-Type: application/json' \
  -d '{"threshold":-18,"criticalOffset":2,"warningMinutes":1,"offlineMinutes":1,"cooldownMinutes":1}'
```

Send a normal reading:

```bash
curl -X POST http://localhost:3000/api/readings \
  -H 'Content-Type: application/json' \
  -d '{"deviceId":"coldroom-1","token":"change-this-token","temperature":-18.2}'
```

Test high temperature — send a hot reading, wait 70 seconds, send it again, then wait up to 30 seconds:

```bash
curl -X POST http://localhost:3000/api/readings \
  -H 'Content-Type: application/json' \
  -d '{"deviceId":"coldroom-1","token":"change-this-token","temperature":-15}'
```

Test power failure — simply stop sending for 2 minutes. An OFFLINE alert will appear.

Check the result:

```bash
curl http://localhost:3000/api/status
curl http://localhost:3000/api/alerts
```

Restore the real settings in the dashboard when finished.

## Alerts and settings

Each client sets their own temperature limit — no code change is needed. Click the pencil next to **Warning above** on the status card for a quick change, or use the **Alert settings** panel for all options (including the critical offset).

| Setting | Default | Meaning |
|---|---|---|
| Warning above | −18 °C | temperature limit |
| Critical offset | 2 °C | critical at −16 °C |
| High for (min) | 5 | how long the temperature must stay high |
| Offline after (min) | 5 | no signal for this long = power failure alert |
| Repeat after (min) | 30 | cooldown between repeat alerts |
| Alert emails | empty | comma-separated email addresses |

## Closed-hours schedule

The "Closed-hours alerts" panel controls when notifications are sent. Defaults:

| Setting | Default | Meaning |
|---|---|---|
| Only warn when shop is closed | on | silences push/email during opening hours |
| Weekday from / until | 18:00 → 08:00 | night window (crosses midnight correctly) |
| Saturday all day | on | UAE weekend |
| Sunday all day | on | UAE weekend |

Times use `Asia/Dubai` (change with the `TIMEZONE` environment variable). **Readings are always stored and the dashboard always shows the live state** — only notifications are silenced. An alert that starts at night stays in the history even after the shop opens.

For testing, either turn the schedule off or set the weekday window to cover the current time.

## API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/readings` | device sends `{ deviceId, token, temperature }` |
| GET | `/api/status` | current temperature, state, last signal |
| GET | `/api/alerts?limit=50` | alert history |
| GET / PUT | `/api/settings` | read / change settings |
| GET | `/api/push/vapidKey` | push key for the browser |
| POST | `/api/push/subscribe` | save a phone push subscription |

## Troubleshooting

| Problem | Check |
|---|---|
| Dashboard says "Connecting to the monitoring server" | Is the server running on port 3000? Is `VITE_API_URL` correct? |
| No readings arrive | Check `DEVICE_TOKEN`, `SERVER_URL`, WiFi signal, sensor wiring on GPIO 4, Serial Monitor output |
| OFFLINE alert but device looks fine | The site WiFi dropped; a missed heartbeat looks the same as a power cut |
| Push notifications do not arrive | Need HTTPS (or localhost), permission granted, and "Enable notifications" tapped on the phone |
| Emails do not arrive | SMTP settings in `server/.env` and email addresses in dashboard settings |
| No alerts during the day | This is intended — the closed-hours schedule silences notifications while the shop is open |
| Sensor reads wrongly | Probe touching a wall or coil; move it into the room air flow |

## Security before real clients

- Change `DEVICE_TOKEN`.
- Add login/authentication before exposing the dashboard publicly.
- Always use HTTPS.
- Keep `server/.env` and `device/config.h` private.
