import crypto from 'crypto';
import jwt from 'jsonwebtoken';

const ALGORITHM = 'HS256';

export const signAccessToken = (user) =>
  jwt.sign({ role: user.role }, process.env.JWT_ACCESS_SECRET, {
    subject: String(user._id),
    expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m',
    algorithm: ALGORITHM,
  });

export const signRefreshToken = (user) =>
  jwt.sign({}, process.env.JWT_REFRESH_SECRET, {
    subject: String(user._id),
    expiresIn: process.env.JWT_REFRESH_EXPIRES || '7d',
    jwtid: crypto.randomUUID(), // makes every refresh token different
    algorithm: ALGORITHM,
  });

export const verifyAccessToken = (token) =>
  jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: [ALGORITHM] });

export const verifyRefreshToken = (token) =>
  jwt.verify(token, process.env.JWT_REFRESH_SECRET, { algorithms: [ALGORITHM] });

// Only a hash of each refresh token is stored in the database. SHA-256 is used instead of
// bcrypt here because bcrypt only reads the first 72 bytes and a JWT is longer than that.
export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
