import User, { ROLES } from '../models/User.js';
import { HttpError, asyncHandler, assertId } from '../utils/errors.js';

// GET /api/users   (admin)
export const listUsers = asyncHandler(async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.json({ users });
});

// PATCH /api/users/:id/role   { role: "staff" }   (admin)
export const setRole = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const { role } = req.body;
  if (!ROLES.includes(role)) throw new HttpError(400, `Role must be one of: ${ROLES.join(', ')}`);
  if (String(req.user._id) === req.params.id) {
    throw new HttpError(400, 'You cannot change your own role');
  }

  const user = await User.findByIdAndUpdate(req.params.id, { role }, { returnDocument: 'after' });
  if (!user) throw new HttpError(404, 'User not found');
  res.json({ user });
});
