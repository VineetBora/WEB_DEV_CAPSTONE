// "Today" and "now" are always read in APP_TIMEZONE so token numbers reset at local midnight.
const zone = () => process.env.APP_TIMEZONE || 'Asia/Kolkata';

// Returns YYYY-MM-DD
export function dateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone(),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

// Minutes since midnight
export function minutesNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone(),
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === 'hour').value) % 24;
  const minute = Number(parts.find((p) => p.type === 'minute').value);
  return hour * 60 + minute;
}

export function isValidDateKey(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

// The last n date keys ending today, oldest first. Uses UTC maths on the date string,
// so daylight saving changes cannot skip or repeat a day.
export function lastDateKeys(n) {
  const [y, m, d] = dateKey().split('-').map(Number);
  const keys = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    keys.push(new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10));
  }
  return keys;
}
