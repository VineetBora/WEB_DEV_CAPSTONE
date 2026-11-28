import Order from '../models/Order.js';
import { HttpError, asyncHandler } from '../utils/errors.js';
import { dateKey, isValidDateKey, lastDateKeys } from '../utils/time.js';

const money = (n) => Math.round((n || 0) * 100) / 100;

function readDate(value) {
  if (!value) return dateKey();
  if (!isValidDateKey(value)) throw new HttpError(400, 'date must look like 2026-11-28');
  return value;
}

function readInt(value, fallback, min, max) {
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? fallback : Math.min(max, Math.max(min, n));
}

// Most ordered items: one row per order line, grouped by menu item.
const topItemsPipeline = (match, limit) => [
  { $match: match },
  { $unwind: '$items' },
  {
    $group: {
      _id: '$items.menuItem',
      name: { $first: '$items.name' },
      quantity: { $sum: '$items.quantity' },
      revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
    },
  },
  { $sort: { quantity: -1, revenue: -1, name: 1 } },
  { $limit: limit },
  { $project: { _id: 0, menuItem: '$_id', name: 1, quantity: 1, revenue: 1 } },
];

// GET /api/reports/summary?date=YYYY-MM-DD&limit=10
// Sales of one day: number of orders, revenue, and the most ordered items.
export const summary = asyncHandler(async (req, res) => {
  const date = readDate(req.query.date);
  const limit = readInt(req.query.limit, 10, 1, 50);

  const [[totals], topItems] = await Promise.all([
    Order.aggregate([
      { $match: { dateKey: date } },
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          revenue: { $sum: '$total' },
          itemsSold: { $sum: { $sum: '$items.quantity' } },
        },
      },
    ]),
    Order.aggregate(topItemsPipeline({ dateKey: date }, limit)),
  ]);

  const orders = totals?.orders || 0;
  const revenue = money(totals?.revenue);
  res.json({
    date,
    totalOrders: orders,
    revenue,
    itemsSold: totals?.itemsSold || 0,
    averageOrder: orders ? money(revenue / orders) : 0,
    topItems: topItems.map((i) => ({ ...i, revenue: money(i.revenue) })),
  });
});

// GET /api/reports/daily-sales?days=7
// Orders and revenue for each of the last N days (days with no orders show zero).
export const dailySales = asyncHandler(async (req, res) => {
  const days = readInt(req.query.days, 7, 1, 90);
  const keys = lastDateKeys(days);

  const rows = await Order.aggregate([
    { $match: { dateKey: { $in: keys } } },
    { $group: { _id: '$dateKey', orders: { $sum: 1 }, revenue: { $sum: '$total' } } },
  ]);
  const byDay = new Map(rows.map((r) => [r._id, r]));

  res.json({
    days,
    sales: keys.map((date) => ({
      date,
      orders: byDay.get(date)?.orders || 0,
      revenue: money(byDay.get(date)?.revenue),
    })),
  });
});

// GET /api/reports/top-items?days=7&limit=10
// Most ordered items over the last N days.
export const topItems = asyncHandler(async (req, res) => {
  const days = readInt(req.query.days, 7, 1, 90);
  const limit = readInt(req.query.limit, 10, 1, 50);

  const items = await Order.aggregate(topItemsPipeline({ dateKey: { $in: lastDateKeys(days) } }, limit));
  res.json({ days, topItems: items.map((i) => ({ ...i, revenue: money(i.revenue) })) });
});
