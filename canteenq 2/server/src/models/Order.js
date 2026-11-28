import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

export const STATUSES = ['placed', 'preparing', 'ready'];

// A copy of name and price is saved in the order, so old orders and reports stay correct
// even if the menu item is renamed, re-priced or deleted later.
const lineSchema = new mongoose.Schema(
  {
    menuItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: {
      type: [lineSchema],
      validate: [(v) => v.length > 0, 'An order needs at least one item'],
    },
    total: { type: Number, required: true, min: 0 },
    tokenNumber: { type: Number, required: true },
    dateKey: { type: String, required: true }, // YYYY-MM-DD, used for daily token numbers and reports
    pickupSlot: { type: String, required: true }, // HH:mm
    status: { type: String, enum: STATUSES, default: 'placed' },
  },
  { timestamps: true }
);

orderSchema.index({ dateKey: 1, tokenNumber: 1 }, { unique: true });
orderSchema.index({ dateKey: 1, pickupSlot: 1, status: 1 });
orderSchema.index({ user: 1, createdAt: -1 });

cleanJson(orderSchema);

export default mongoose.model('Order', orderSchema);
