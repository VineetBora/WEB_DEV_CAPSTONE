import mongoose from 'mongoose';

// One document per day (_id is the date, like "2026-11-28"). $inc on it gives the next token
// number, and MongoDB does that atomically so two students never get the same token.
const counterSchema = new mongoose.Schema(
  {
    _id: { type: String },
    seq: { type: Number, default: 0 },
  },
  { versionKey: false }
);

export default mongoose.model('Counter', counterSchema);
