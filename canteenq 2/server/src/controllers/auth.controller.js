import User from '../models/User.js';
import { HttpError, asyncHandler } from '../utils/errors.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Makes a new pair of tokens and remembers the hash of the refresh token (max 5 devices).
async function issueTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  await User.updateOne(
    { _id: user._id },
    { $push: { refreshTokens: { $each: [hashToken(refreshToken)], $slice: -5 } } }
  );
  return { accessToken, refreshToken };
}

// Anyone can register, but only as a student. An admin promotes staff later.
export const register = asyncHandler(async (req, res) => {
  const name = String(req.body.name ?? '').trim();
  const email = String(req.body.email ?? '').trim().toLowerCase();
  const password = String(req.body.password ?? '');

  if (name.length < 2) throw new HttpError(400, 'Name must be at least 2 characters');
  if (!EMAIL.test(email)) throw new HttpError(400, 'Enter a valid email address');
  if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
  if (await User.exists({ email })) {
    throw new HttpError(409, 'An account with this email already exists');
  }

  const user = await User.create({ name, email, password });
  const tokens = await issueTokens(user);
  res.status(201).json({ user, ...tokens });
});

export const login = asyncHandler(async (req, res) => {
  const email = String(req.body.email ?? '').trim().toLowerCase();
  const password = String(req.body.password ?? '');

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new HttpError(401, 'Incorrect email or password');
  }

  const tokens = await issueTokens(user);
  res.json({ user, ...tokens });
});

// Refresh token rotation: the old refresh token is removed and a new pair is returned.
// A token that was already used (or logged out) is rejected.
export const refresh = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (typeof refreshToken !== 'string') throw new HttpError(401, 'Refresh token missing');

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new HttpError(401, 'Session expired, please log in again');
  }

  const user = await User.findOneAndUpdate(
    { _id: payload.sub, refreshTokens: hashToken(refreshToken) },
    { $pull: { refreshTokens: hashToken(refreshToken) } },
    { returnDocument: 'after' }
  );
  if (!user) throw new HttpError(401, 'Session expired, please log in again');

  const tokens = await issueTokens(user);
  res.json({ user, ...tokens });
});

export const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (typeof refreshToken === 'string') {
    const hash = hashToken(refreshToken);
    await User.updateOne({ refreshTokens: hash }, { $pull: { refreshTokens: hash } });
  }
  res.json({ ok: true });
});

export const me = (req, res) => {
  res.json({ user: req.user });
};
