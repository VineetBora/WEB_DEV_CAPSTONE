import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

export const ROLES = ['student', 'staff', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false }, // bcrypt hash
    role: { type: String, enum: ROLES, default: 'student' },
    // SHA-256 hashes of the refresh tokens that are still valid (one per logged-in device)
    refreshTokens: { type: [String], default: [], select: false },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.password);
};

cleanJson(userSchema);

export default mongoose.model('User', userSchema);
