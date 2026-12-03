#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include "config.h"

OneWire oneWire(SENSOR_PIN);
DallasTemperature sensors(&oneWire);

void blink(int times) {
  for (int i = 0; i < times; i++) {
    digitalWrite(STATUS_LED_PIN, HIGH);
    delay(120);
    digitalWrite(STATUS_LED_PIN, LOW);
    delay(120);
  }
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.print("Connecting to WiFi: ");
  Serial.println(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
}

bool sendReading(float temperature) {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi not connected");
    return false;
  }

  String payload = "{\"deviceId\":\"";
  payload += DEVICE_ID;
  payload += "\",\"token\":\"";
  payload += DEVICE_TOKEN;
  payload += "\",\"temperature\":";
  payload += String(temperature, 2);
  payload += "}";

  HTTPClient http;
  String url = String(SERVER_URL) + "/api/readings";

  if (strncmp(SERVER_URL, "https", 5) == 0) {
    WiFiClientSecure client;
    client.setInsecure();
    http.begin(client, url);
  } else {
    WiFiClient client;
    http.begin(client, url);
  }

  http.addHeader("Content-Type", "application/json");
  int code = http.POST(payload);
  String response = http.getString();
  http.end();

  Serial.print("HTTP ");
  Serial.print(code);
  Serial.print(" -> ");
  Serial.println(response);
  return code == 200;
}

void setup() {
  Serial.begin(115200);
  pinMode(STATUS_LED_PIN, OUTPUT);
  sensors.begin();
  connectWiFi();
  Serial.print("IP address: ");
  Serial.println(WiFi.localIP());
}

void loop() {
  sensors.requestTemperatures();
  float temperature = sensors.getTempCByIndex(0);

  if (temperature == DEVICE_DISCONNECTED_C || temperature < -100 || temperature > 200) {
    Serial.println("Sensor read failed");
    blink(4);
    delay(10000);
    return;
  }

  Serial.print("Temperature: ");
  Serial.println(temperature);

  if (sendReading(temperature)) {
    blink(1);
  } else {
    blink(3);
    delay(15000);
    sendReading(temperature);
  }

  delay(READING_INTERVAL_MS);
}
