#!/data/data/com.termux/files/usr/bin/bash
curl -s -X POST http://localhost:3000/api/readings \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"coldroom-1","token":"test-token-123","temperature":2.5}'
echo " -> Sent normal ping (Power & Temp restored)"
