import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import RefreshToken from '../models/RefreshToken.js';
import PasswordResetToken from '../models/PasswordResetToken.js';
import EmailVerificationToken from '../models/EmailVerificationToken.js';

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const generateRawToken = () => crypto.randomBytes(32).toString('hex');

/**
 * Persists a refresh token record (hashed) so it can be revoked/rotated.
 */
const storeRefreshToken = async (userId, refreshToken, meta = {}) => {
  const decoded = jwt.decode(refreshToken);
  const expiresAt = new Date(decoded.exp * 1000);
  return RefreshToken.create({
    user: userId,
    tokenHash: hashToken(refreshToken),
    userAgent: meta.userAgent,
    ip: meta.ip,
    expiresAt,
  });
};

const findValidRefreshToken = async (refreshToken) => {
  const tokenHash = hashToken(refreshToken);
  return RefreshToken.findOne({ tokenHash, revoked: false, expiresAt: { $gt: new Date() } });
};

const revokeRefreshToken = async (refreshToken) => {
  const tokenHash = hashToken(refreshToken);
  return RefreshToken.updateOne({ tokenHash }, { $set: { revoked: true } });
};

const revokeAllUserRefreshTokens = async (userId) =>
  RefreshToken.updateMany({ user: userId, revoked: false }, { $set: { revoked: true } });

/**
 * Creates a password reset token, returns the raw (unhashed) token to be
 * emailed to the user. Only the hash is stored in the database.
 */
const createPasswordResetToken = async (userId) => {
  const rawToken = generateRawToken();
  await PasswordResetToken.create({
    user: userId,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes
  });
  return rawToken;
};

const consumePasswordResetToken = async (rawToken) => {
  const tokenHash = hashToken(rawToken);
  const record = await PasswordResetToken.findOne({
    tokenHash,
    used: false,
    expiresAt: { $gt: new Date() },
  });
  if (!record) return null;
  record.used = true;
  await record.save();
  return record;
};

const createEmailVerificationToken = async (userId) => {
  const rawToken = generateRawToken();
  await EmailVerificationToken.create({
    user: userId,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
  });
  return rawToken;
};

const consumeEmailVerificationToken = async (rawToken) => {
  const tokenHash = hashToken(rawToken);
  const record = await EmailVerificationToken.findOne({
    tokenHash,
    used: false,
    expiresAt: { $gt: new Date() },
  });
  if (!record) return null;
  record.used = true;
  await record.save();
  return record;
};

export {
  hashToken,
  generateRawToken,
  storeRefreshToken,
  findValidRefreshToken,
  revokeRefreshToken,
  revokeAllUserRefreshTokens,
  createPasswordResetToken,
  consumePasswordResetToken,
  createEmailVerificationToken,
  consumeEmailVerificationToken,
};
