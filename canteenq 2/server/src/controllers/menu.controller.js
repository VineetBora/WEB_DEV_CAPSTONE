import MenuItem from '../models/MenuItem.js';
import { broadcastMenuChange } from '../socket.js';
import { HttpError, asyncHandler, assertId } from '../utils/errors.js';

// Reads and checks the fields from the request. With partial = true only the fields that
// were sent are checked (used for updates).
function readFields(body, { partial }) {
  const out = {};

  if (!partial || body.name !== undefined) {
    const name = String(body.name ?? '').trim();
    if (!name) throw new HttpError(400, 'Item name is required');
    out.name = name;
  }

  if (!partial || body.price !== undefined) {
    const raw = body.price;
    const price = raw === '' || raw === null || raw === undefined ? NaN : Number(raw);
    if (!Number.isFinite(price) || price < 0) {
      throw new HttpError(400, 'Price must be a number, 0 or more');
    }
    out.price = Math.round(price * 100) / 100;
  }

  if (body.description !== undefined) out.description = String(body.description).trim();
  if (body.category !== undefined) out.category = String(body.category).trim() || 'Other';
  if (body.available !== undefined) out.available = Boolean(body.available);
  return out;
}

export const listMenu = asyncHandler(async (req, res) => {
  const items = await MenuItem.find().sort({ category: 1, name: 1 });
  res.json({ items });
});

export const createItem = asyncHandler(async (req, res) => {
  const item = await MenuItem.create(readFields(req.body, { partial: false }));
  broadcastMenuChange();
  res.status(201).json({ item });
});

export const updateItem = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const item = await MenuItem.findByIdAndUpdate(
    req.params.id,
    readFields(req.body, { partial: true }),
    { returnDocument: 'after', runValidators: true }
  );
  if (!item) throw new HttpError(404, 'Menu item not found');
  broadcastMenuChange();
  res.json({ item });
});

export const removeItem = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const item = await MenuItem.findByIdAndDelete(req.params.id);
  if (!item) throw new HttpError(404, 'Menu item not found');
  broadcastMenuChange();
  res.json({ ok: true });
});
