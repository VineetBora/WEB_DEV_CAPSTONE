import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

const menuItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Item name is required'], trim: true, maxlength: 80 },
    description: { type: String, trim: true, default: '', maxlength: 200 },
    category: { type: String, trim: true, default: 'Other', maxlength: 40 },
    price: { type: Number, required: [true, 'Price is required'], min: [0, 'Price cannot be negative'] },
    available: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Same name in different letter case counts as a duplicate
menuItemSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

cleanJson(menuItemSchema);

export default mongoose.model('MenuItem', menuItemSchema);
