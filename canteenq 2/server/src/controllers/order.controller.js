import Counter from '../models/Counter.js';
import MenuItem from '../models/MenuItem.js';
import Order, { STATUSES } from '../models/Order.js';
import { broadcastNewOrder, broadcastOrderUpdate } from '../socket.js';
import { HttpError, asyncHandler, assertId } from '../utils/errors.js';
import { MAX_PER_SLOT, isValidSlot, slotMinutes } from '../utils/slots.js';
import { dateKey, isValidDateKey, minutesNow } from '../utils/time.js';

const MAX_QTY_PER_ITEM = 10;
const MAX_DIFFERENT_ITEMS = 20;

// Next token for the day. If two first-orders of the day race to create the counter,
// one gets a duplicate key error and simply tries again.
async function nextToken(key) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const counter = await Counter.findOneAndUpdate(
        { _id: key },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: 'after' }
      );
      return counter.seq;
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  throw new HttpError(503, 'The canteen is busy, please try again');
}

// POST /api/orders   { items: [{ menuItemId, quantity }], pickupSlot: "13:00" }
// Prices and the total are always taken from the database, never from the request.
export const placeOrder = asyncHandler(async (req, res) => {
  const { items, pickupSlot } = req.body;

  if (!Array.isArray(items) || items.length === 0) throw new HttpError(400, 'Add at least one item');
  if (items.length > MAX_DIFFERENT_ITEMS) throw new HttpError(400, 'Too many different items in one order');
  if (!isValidSlot(pickupSlot)) throw new HttpError(400, 'Choose a valid pick-up time');
  if (slotMinutes(pickupSlot) < minutesNow()) {
    throw new HttpError(400, 'That pick-up time has already passed, choose a later one');
  }

  // Merge repeated items and check quantities
  const wanted = new Map();
  for (const line of items) {
    const id = String(line?.menuItemId ?? '');
    assertId(id, 'One of the items is invalid');
    const quantity = Number(line.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) throw new HttpError(400, 'Quantity must be a whole number');
    wanted.set(id, (wanted.get(id) || 0) + quantity);
  }
  for (const quantity of wanted.values()) {
    if (quantity > MAX_QTY_PER_ITEM) {
      throw new HttpError(400, `You can order at most ${MAX_QTY_PER_ITEM} of one item`);
    }
  }

  const menuItems = await MenuItem.find({ _id: { $in: [...wanted.keys()] } });
  if (menuItems.length !== wanted.size) throw new HttpError(400, 'One of the items is no longer on the menu');

  const soldOut = menuItems.filter((m) => !m.available);
  if (soldOut.length) {
    throw new HttpError(409, `${soldOut.map((m) => m.name).join(', ')} is sold out right now`);
  }

  const lines = menuItems.map((m) => ({
    menuItem: m._id,
    name: m.name,
    price: m.price,
    quantity: wanted.get(String(m._id)),
  }));
  const total = Math.round(lines.reduce((sum, l) => sum + l.price * l.quantity, 0) * 100) / 100;

  const key = dateKey();
  const taken = await Order.countDocuments({ dateKey: key, pickupSlot });
  if (taken >= MAX_PER_SLOT) throw new HttpError(409, 'That time slot is full, please pick another one');

  const tokenNumber = await nextToken(key);
  const order = await Order.create({
    user: req.user._id,
    items: lines,
    total,
    tokenNumber,
    dateKey: key,
    pickupSlot,
  });
  await order.populate('user', 'name email');

  broadcastNewOrder(order);
  res.status(201).json({ order });
});

// GET /api/orders/mine?page=1&limit=10   (order history of the logged in user)
export const myOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const filter = { user: req.user._id };

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('user', 'name email'),
    Order.countDocuments(filter),
  ]);

  res.json({ orders, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

// GET /api/orders?date=YYYY-MM-DD&status=placed&slot=13:00   (staff, defaults to today)
export const listOrders = asyncHandler(async (req, res) => {
  const { date, status, slot } = req.query;
  if (date && !isValidDateKey(date)) throw new HttpError(400, 'date must look like 2026-11-28');
  if (status && !STATUSES.includes(status)) throw new HttpError(400, 'Unknown status');

  const filter = { dateKey: date || dateKey() };
  if (status) filter.status = status;
  if (slot) filter.pickupSlot = String(slot);

  const orders = await Order.find(filter)
    .sort({ pickupSlot: 1, tokenNumber: 1 })
    .populate('user', 'name email');
  res.json({ date: filter.dateKey, orders });
});

// GET /api/orders/:id   (the owner, or staff/admin)
export const getOrder = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) throw new HttpError(404, 'Order not found');

  const isOwner = String(order.user._id) === String(req.user._id);
  if (!isOwner && req.user.role === 'student') throw new HttpError(403, 'This is not your order');
  res.json({ order });
});

// PATCH /api/orders/:id/status   { status: "preparing" }
// Status only moves forward one step: placed -> preparing -> ready
export const updateStatus = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const { status } = req.body;
  if (!STATUSES.includes(status)) throw new HttpError(400, `Status must be one of: ${STATUSES.join(', ')}`);

  const order = await Order.findById(req.params.id);
  if (!order) throw new HttpError(404, 'Order not found');

  const expectedNext = STATUSES[STATUSES.indexOf(order.status) + 1];
  if (status !== expectedNext) {
    throw new HttpError(
      400,
      expectedNext
        ? `This order is "${order.status}", the next status is "${expectedNext}"`
        : 'This order is already ready'
    );
  }

  // The status in the filter stops two staff members from changing the same order at once
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status },
    { status },
    { returnDocument: 'after' }
  ).populate('user', 'name email');
  if (!updated) throw new HttpError(409, 'Someone else just updated this order, please refresh');

  broadcastOrderUpdate(updated);
  res.json({ order: updated });
});
