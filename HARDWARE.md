# Hardware shopping list — copy & paste

One box per coldroom. Everything below is Phase 1 (basic temperature + power-failure warning).

## Copy-paste order list

```
COLDROOM MONITOR - ORDER LIST (per coldroom)

1 x ESP32 DevKit V1 WiFi board (30-pin)
1 x DS18B20 waterproof temperature sensor with 1 m cable
1 x 4.7 kohm resistor (or a small resistor kit)
1 x 5V 2A USB power adapter
1 x USB cable matching the ESP32 socket (micro-USB or USB-C)
6 x Dupont jumper wires (female to female)
1 x small breadboard (optional but helpful)
1 x plastic enclosure box with cable gland
```

Approximate prices in UAE (Amazon.ae / Noon / local electronics shop in Deira or Bur Dubai):

| Item | What to ask for | Qty | Approx. |
|---|---|---|---|
| ESP32 DevKit V1 | WiFi + Bluetooth, 30-pin, with pins soldered | 1 | AED 25–40 |
| Temperature sensor | DS18B20 **waterproof**, 1 m cable | 1 | AED 15–25 |
| Resistor | 4.7 kΩ (or resistor kit) | 1 | AED 1–5 |
| Power adapter | 5V / 2A USB wall adapter | 1 | AED 20–30 |
| USB cable | micro-USB or USB-C, matching board | 1 | AED 10–15 |
| Jumper wires | Dupont female–female, 10–20 cm | 6 | AED 10 |
| Breadboard | Mini breadboard (optional) | 1 | AED 10 |
| Enclosure | Small plastic box + cable gland | 1 | AED 20–40 |

**Total per coldroom: roughly AED 100–160 (~USD 27–44).**

You also need a place to run the server: an old PC, a small VPS, or a Raspberry Pi. A basic VPS is about AED 20–40/month.

## Wiring — copy & paste

```
DS18B20 red   (VCC)  -> ESP32 3V3
DS18B20 black (GND)  -> ESP32 GND
DS18B20 yellow(DATA) -> ESP32 GPIO 4

4.7 kohm resistor between DATA and 3V3 (pull-up)
```

Check your sensor's wire colours — some sensors use a different colour for DATA.

## What you need to install the sensor

- Drill a small hole in the coldroom panel near the door.
- Feed the sensor cable through the hole and seal it with silicone or the cable gland.
- Put the sensor probe where it measures **room air**, not touching the wall, the coil, or the door.
- Mount the ESP32 box **outside** the coldroom, near a power socket and with good WiFi signal.

## Network requirements

- The site WiFi must reach the ESP32.
- For phone push notifications and PWA install, the server must be served over **HTTPS**.

## Optional — Phase 2 only (do not buy yet)

### Cheap option instead of a big battery

A **NO/NC 230 V AC relay** or an **isolated AC detection module** is a cheap way to sense "power is on" (about AED 20–40).

```
1 x 230 V AC relay module with NO + NC contacts (or optocoupler AC detector)
1 x small 5000 mAh power bank - RECOMMENDED (AED 40-60)
   (a supercapacitor module is an even cheaper alternative for one message)
1 x fuse + insulated enclosure for the mains side
```

Important:

- A relay **alone** does not help if the ESP32 is powered from the same mains. When mains fails, the ESP32 dies too and cannot send a "power off" message. Phase 1 already handles this: the server sees the missing heartbeat and raises the power-failure alert.
- A **small 5000 mAh power bank is the recommended cheap upgrade**. It only needs to keep the ESP32 alive long enough to send an immediate, explicit "POWER FAILURE" message, and it can usually power the board for many hours afterwards — no big battery needed.
- Buy a power bank with an **always-on / low-current mode**. Some power banks switch themselves off when the device draws very little current, which would look like a power failure.
- **Never connect mains voltage to an ESP32 pin.** Put the relay coil or detector on the mains side inside an insulated box with a fuse; run only the dry NO/NC contact (with a pull-up resistor) to a GPIO pin. Use the NC contact so a broken wire also looks like "power off".
- Firmware change needed later: add `mainsOk` to the reading JSON and send immediately when it changes from `true` to `false`. The server can then say "mains lost" instead of only "device offline". When mains returns and the device boots, it sends `mainsOk: true` and the alert is resolved.

### Other Phase 2 parts

```
1 x USB power bank 10000 mAh (longer runtime, optional instead of the cheap option above)
1 x ESP32 4G kit (A7670 / SIM7600) + local UAE SIM (sites without WiFi)
```

Do not buy these until the Phase 1 alerts have been tested and work well.
