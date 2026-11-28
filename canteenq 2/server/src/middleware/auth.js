import User from '../models/User.js';
import { HttpError, asyncHandler } from '../utils/errors.js';
import { verifyAccessToken } from '../utils/tokens.js';

// Checks the access token and loads the user from the database, so a changed role or a
// deleted account takes effect straight away.
export const authenticate = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Please log in first');

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new HttpError(401, 'Your session has expired');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw new HttpError(401, 'This account no longer exists');

  req.user = user;
  next();
});

// RBAC: requireRole('staff', 'admin') lets only those roles through.
export const requireRole =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user?.role)
      ? next()
      : next(new HttpError(403, 'You do not have permission to do this'));
