// "13:00" -> "1:00 PM"
export function slotLabel(slot) {
  const [h, m] = slot.split(':').map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function money(value) {
  const n = Number(value) || 0;
  return `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;
}

export function dateTime(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function longDate(key) {
  // key is YYYY-MM-DD
  return new Date(`${key}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export const STATUS_LABEL = {
  placed: 'Order placed',
  preparing: 'Being prepared',
  ready: 'Ready for pick-up',
};
