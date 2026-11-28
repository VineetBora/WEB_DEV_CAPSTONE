import Order from '../models/Order.js';
import { HttpError, asyncHandler } from '../utils/errors.js';
import { MAX_PER_SLOT, SLOTS, slotMinutes } from '../utils/slots.js';
import { dateKey, isValidDateKey, minutesNow } from '../utils/time.js';

// GET /api/slots   (any logged in user)
// Today's slots with how many orders each already has, so students can pick one that is free.
export const availability = asyncHandler(async (req, res) => {
  const key = dateKey();
  const rows = await Order.aggregate([
    { $match: { dateKey: key } },
    { $group: { _id: '$pickupSlot', count: { $sum: 1 } } },
  ]);
  const counts = new Map(rows.map((r) => [r._id, r.count]));
  const now = minutesNow();

  res.json({
    date: key,
    slots: SLOTS.map((slot) => {
      const count = counts.get(slot) || 0;
      return {
        slot,
        count,
        capacity: MAX_PER_SLOT,
        full: count >= MAX_PER_SLOT,
        past: slotMinutes(slot) < now,
      };
    }),
  });
});

// GET /api/slots/summary?date=YYYY-MM-DD   (staff)
// The unique twist: how many orders are due in each pick-up slot, split by status.
export const summary = asyncHandler(async (req, res) => {
  const { date } = req.query;
  if (date && !isValidDateKey(date)) throw new HttpError(400, 'date must look like 2026-11-28');
  const key = date || dateKey();

  const rows = await Order.aggregate([
    { $match: { dateKey: key } },
    { $group: { _id: { slot: '$pickupSlot', status: '$status' }, count: { $sum: 1 } } },
  ]);

  const bySlot = new Map(SLOTS.map((slot) => [slot, { slot, placed: 0, preparing: 0, ready: 0 }]));
  for (const { _id, count } of rows) {
    if (!bySlot.has(_id.slot)) bySlot.set(_id.slot, { slot: _id.slot, placed: 0, preparing: 0, ready: 0 });
    bySlot.get(_id.slot)[_id.status] = count;
  }

  const slots = [...bySlot.values()]
    .map((s) => ({ ...s, total: s.placed + s.preparing + s.ready, pending: s.placed + s.preparing }))
    .sort((a, b) => a.slot.localeCompare(b.slot));

  res.json({
    date: key,
    slots,
    totalOrders: slots.reduce((n, s) => n + s.total, 0),
    pendingOrders: slots.reduce((n, s) => n + s.pending, 0),
  });
});
