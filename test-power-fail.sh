#!/data/data/com.termux/files/usr/bin/bash
node -e '
const Database = require("better-sqlite3");
const dbFile = require("fs").readdirSync("server/data").find(f => f.endsWith(".db"));
const db = new Database("server/data/" + dbFile);
const twentyMinsAgo = new Date(Date.now() - 20 * 60 * 1000).toISOString();
db.prepare("UPDATE readings SET createdAt = ? WHERE deviceId = ?").run(twentyMinsAgo, "coldroom-1");
console.log("Simulated 20 mins offline -> POWER FAILURE alarm will fire within 30 seconds!");
'
