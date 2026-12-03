#!/data/data/com.termux/files/usr/bin/bash
curl -s -X POST http://localhost:3000/api/readings \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"coldroom-1","token":"test-token-123","temperature":12.0}' > /dev/null

node -e '
const Database = require("better-sqlite3");
const dbFile = require("fs").readdirSync("server/data").find(f => f.endsWith(".db"));
const db = new Database("server/data/" + dbFile);
const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
db.prepare("UPDATE readings SET createdAt = ? WHERE id = (SELECT MAX(id) FROM readings WHERE deviceId = ?)").run(fifteenMinsAgo, "coldroom-1");
console.log("High temp (12.0C) active for 15 mins -> HIGH TEMPERATURE alarm will fire within 30 seconds!");
'
