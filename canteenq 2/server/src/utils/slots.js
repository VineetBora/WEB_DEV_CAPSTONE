// Pick-up slots, in 24h "HH:mm" format. Import config.js before this file so .env is loaded.
const SLOT_FORMAT = /^([01]\d|2[0-3]):[0-5]\d$/;

export const slotMinutes = (slot) => {
  const [h, m] = slot.split(':').map(Number);
  return h * 60 + m;
};

const toSlot = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

function buildSlots() {
  const custom = (process.env.PICKUP_SLOTS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (custom.length) {
    const bad = custom.filter((s) => !SLOT_FORMAT.test(s));
    if (bad.length) {
      console.error(`PICKUP_SLOTS has invalid values: ${bad.join(', ')}. Use HH:mm like 13:00.`);
      process.exit(1);
    }
    return [...new Set(custom)].sort();
  }

  const start = process.env.SLOT_START || '10:30';
  const end = process.env.SLOT_END || '15:30';
  const step = Number(process.env.SLOT_INTERVAL_MIN) || 30;
  if (!SLOT_FORMAT.test(start) || !SLOT_FORMAT.test(end) || step < 5) {
    console.error('SLOT_START / SLOT_END must look like 10:30 and SLOT_INTERVAL_MIN must be 5 or more.');
    process.exit(1);
  }

  const slots = [];
  for (let t = slotMinutes(start); t <= slotMinutes(end); t += step) slots.push(toSlot(t));
  return slots;
}

export const SLOTS = buildSlots();
export const MAX_PER_SLOT = Number(process.env.MAX_ORDERS_PER_SLOT) || 15;
export const isValidSlot = (slot) => typeof slot === 'string' && SLOTS.includes(slot);
