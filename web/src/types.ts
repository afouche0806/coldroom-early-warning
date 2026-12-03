export type DeviceState = 'OK' | 'WARNING' | 'CRITICAL' | 'OFFLINE' | 'NO DATA';

export interface DeviceStatus {
  id: string;
  name: string;
  state: DeviceState;
  temperature: number | null;
  lastSeen: string | null;
  highForMinutes: number;
  minutesSinceSeen: number | null;
}

export interface Settings {
  threshold: number;
  criticalOffset: number;
  warningMinutes: number;
  offlineMinutes: number;
  cooldownMinutes: number;
  emails: string;
  scheduleEnabled: boolean;
  weekdayStart: string;
  weekdayEnd: string;
  saturdayAllDay: boolean;
  sundayAllDay: boolean;
}

export interface AlertRecord {
  id: number;
  deviceId: string;
  kind: 'high_temp' | 'power_failure';
  severity: 'warning' | 'critical' | 'resolved';
  message: string;
  status: 'open' | 'resolved';
  createdAt: string;
  resolvedAt: string | null;
  lastNotifiedAt: string | null;
}

export interface StatusResponse {
  device: DeviceStatus;
  settings: Settings;
  alertsActive: boolean;
  timeZone: string;
  openAlerts: number;
  serverTime: string;
}
