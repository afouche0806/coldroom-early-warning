# Upgrade list

Ideas to add **after** the basics work well. Do not start these until Phase 1 has been tested on a real coldroom for a while.

Status: `[ ]` not started · `[x]` done

## Hardware

- [ ] **U-01 — Small reserve power (recommended: 5000 mAh power bank)** — keeps the ESP32 alive long enough to send an immediate "POWER FAILURE" message, and usually for many hours afterwards. Use an always-on / low-current model. A supercapacitor is cheaper but only good for one short message. A big battery is only needed if the room must report for days.
- [ ] **U-02 — Mains presence sensor (cheap option)** — a NO/NC 230 V AC relay or isolated AC detector on a GPIO pin. Pair it with the U-01 power bank to send one immediate "mains lost" message. Send `mainsOk` in the reading JSON and resolve the alert when it returns `true`. Never put mains voltage on a GPIO pin.
- [ ] **U-03 — 4G / GSM fallback** — ESP32 + A7670/SIM7600 with a local UAE SIM for coldrooms without reliable WiFi. Server code does not change.
- [ ] **U-04 — Local buzzer and small display** — warns staff standing at the coldroom, even with no internet.
- [ ] **U-05 — Second temperature sensor** — redundancy and detection of a failed sensor.

## Alerts

- [ ] **U-06 — SMS alerts** — most reliable for critical warnings; needs a GSM module or SMS gateway.
- [ ] **U-07 — WhatsApp alerts** — via WhatsApp Business API; popular with clients in the UAE.
- [ ] **U-08 — Alert escalation** — if the first contact does not acknowledge within 15 minutes, notify a second contact, then a manager.
- [ ] **U-09 — Acknowledge button** — client marks "I am handling it"; stops repeat alerts and records who responded.
- [ ] **U-10 — Daily summary email** — min/max/average temperature and any alerts for the previous day.
- [ ] **U-11 — iOS push support** — requires an APNs certificate and native app wrapper.

## Software / dashboard

- [ ] **U-12 — Multiple coldrooms** — dashboard selector, per-room settings and a single client view of all rooms.
- [ ] **U-13 — Temperature chart** — simple line graph with threshold line, zoom by day/week.
- [ ] **U-14 — CSV export** — download readings and alert history.
- [ ] **U-15 — User accounts and client roles** — login, separate clients, admin vs viewer permissions. Needed before giving access to real customers.
- [ ] **U-16 — Defrost-aware rules** — pause or adjust the high-temperature rule during known defrost windows to avoid false alarms.
- [ ] **U-17 — Native Android APK** — wrap the PWA with Capacitor if an app-store-style APK is required (the PWA already works on Android).
- [ ] **U-18 — OTA firmware updates** — update ESP32 devices remotely instead of visiting each site.

## Reliability / operations

- [ ] **U-19 — Sensor calibration settings** — offset per sensor, plus an alert when a sensor reads as disconnected.
- [ ] **U-20 — Database backup** — scheduled copy of `server/data/coldroom.db` off the server.
- [ ] **U-21 — Device heartbeat details** — WiFi signal strength, uptime, firmware version and battery level (after U-01) in the status view.
- [ ] **U-22 — Maintenance log** — record service visits, compressor changes and sensor replacements per coldroom.
- [ ] **U-23 — Public holidays and custom closed days** — let the client add UAE public holidays or one-off closed days to the weekly schedule.
- [ ] **U-24 — Test alert button** — send a sample push/email (forced, ignoring the closed-hours schedule) to check the notification setup.

## Rule of thumb

Add one upgrade at a time. After each change, test it on a real coldroom for at least a week and keep the Phase 1 alerts working.
