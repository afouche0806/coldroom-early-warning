const timeZone = process.env.TIMEZONE || 'Asia/Dubai';

function toMinutes(value) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export function isAlertWindowActive(settings, now = new Date()) {
  if (!settings.scheduleEnabled) return true;

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(now);

  const get = (type) => parts.find((part) => part.type === type)?.value;
  const weekday = get('weekday');
  const minutes = toMinutes(`${get('hour')}:${get('minute')}`);

  if (weekday === 'Sat') return Boolean(settings.saturdayAllDay);
  if (weekday === 'Sun') return Boolean(settings.sundayAllDay);

  const start = toMinutes(settings.weekdayStart);
  const end = toMinutes(settings.weekdayEnd);
  return start <= end
    ? minutes >= start && minutes < end
    : minutes >= start || minutes < end;
}

export function getTimeZone() {
  return timeZone;
}
