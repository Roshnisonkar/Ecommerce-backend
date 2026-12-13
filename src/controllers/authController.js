import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { generateAuthTokens, cookieOptions, verifyRefreshToken } from '../utils/generateTokens.js';
import * as tokenService from '../services/tokenService.js';
import { sendEmail, templates } from '../services/emailService.js';
import * as cloudinaryService from '../services/cloudinaryService.js';

const buildAuthMeta = (req) => ({ userAgent: req.headers['user-agent'], ip: req.ip });

// ---------- Public ----------

const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  const existing = await User.findOne({ email });
  if (existing) throw ApiError.conflict('An account with this email already exists.');

  const user = await User.create({ name, email, password, phone });

  const rawToken = await tokenService.createEmailVerificationToken(user._id);
  const verifyUrl = `${process.env.CLIENT_URL}/verify-email?token=${rawToken}`;
  const { subject, html } = templates.verifyEmail(user.name, verifyUrl);
  sendEmail({ to: user.email, subject, html });

  const { accessToken, refreshToken } = generateAuthTokens(user);
  await tokenService.storeRefreshToken(user._id, refreshToken, buildAuthMeta(req));

  res.cookie('refreshToken', refreshToken, cookieOptions());
  return new ApiResponse(
    201,
    { user: user.toSafeObject(), accessToken },
    'Account created successfully. Please check your email to verify your account.'
  ).send(res);
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Incorrect email or password.');
  }

  if (user.status !== 'active') {
    throw ApiError.forbidden('Your account is not active. Please contact support.');
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const { accessToken, refreshToken } = generateAuthTokens(user);
  await tokenService.storeRefreshToken(user._id, refreshToken, buildAuthMeta(req));

  res.cookie('refreshToken', refreshToken, cookieOptions());
  return new ApiResponse(200, { user: user.toSafeObject(), accessToken }, 'Logged in successfully.').send(
    res
  );
});

const refresh = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!incomingToken) throw ApiError.unauthorized('No refresh token provided.');

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingToken);
  } catch (err) {
    throw ApiError.unauthorized('Invalid or expired refresh token. Please log in again.');
  }

  const stored = await tokenService.findValidRefreshToken(incomingToken);
  if (!stored) throw ApiError.unauthorized('Refresh token has been revoked. Please log in again.');

  const user = await User.findById(decoded.sub);
  if (!user) throw ApiError.unauthorized('User no longer exists.');

  // Rotate refresh token
  await tokenService.revokeRefreshToken(incomingToken);
  const { accessToken, refreshToken } = generateAuthTokens(user);
  await tokenService.storeRefreshToken(user._id, refreshToken, buildAuthMeta(req));

  res.cookie('refreshToken', refreshToken, cookieOptions());
  return new ApiResponse(200, { accessToken }, 'Token refreshed.').send(res);
});

const logout = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.refreshToken || req.body?.refreshToken;
  if (incomingToken) {
    await tokenService.revokeRefreshToken(incomingToken);
  }
  res.clearCookie('refreshToken', { ...cookieOptions(), maxAge: undefined });
  return new ApiResponse(200, null, 'Logged out successfully.').send(res);
});

// ---------- User (requires login) ----------

const logoutAllDevices = asyncHandler(async (req, res) => {
  await tokenService.revokeAllUserRefreshTokens(req.user._id);
  res.clearCookie('refreshToken', { ...cookieOptions(), maxAge: undefined });
  return new ApiResponse(200, null, 'Logged out from all devices.').send(res);
});

const getMe = asyncHandler(async (req, res) => {
  return new ApiResponse(200, { user: req.user }, 'Current user fetched.').send(res);
});

const updateMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) throw ApiError.notFound('User not found.');

  if (req.file) {
    if (user.avatar?.publicId) await cloudinaryService.deleteImage(user.avatar.publicId);
    user.avatar = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/avatars');
  }

  Object.assign(user, req.body);
  await user.save();

  return new ApiResponse(200, { user: user.toSafeObject() }, 'Profile updated successfully.').send(res);
});

// ---------- Public ----------

const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  // Always return a generic success message to prevent user enumeration
  if (user) {
    const rawToken = await tokenService.createPasswordResetToken(user._id);
    const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${rawToken}`;
    const { subject, html } = templates.resetPassword(user.name, resetUrl);
    sendEmail({ to: user.email, subject, html });
  }

  return new ApiResponse(
    200,
    null,
    'If an account with that email exists, a password reset link has been sent.'
  ).send(res);
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const record = await tokenService.consumePasswordResetToken(token);
  if (!record) throw ApiError.badRequest('This password reset link is invalid or has expired.');

  const user = await User.findById(record.user);
  if (!user) throw ApiError.notFound('User not found.');

  user.password = password;
  await user.save();
  await tokenService.revokeAllUserRefreshTokens(user._id);

  return new ApiResponse(200, null, 'Password reset successfully. Please log in again.').send(res);
});

// ---------- User (requires login) ----------

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.badRequest('Current password is incorrect.');
  }

  user.password = newPassword;
  await user.save();
  await tokenService.revokeAllUserRefreshTokens(user._id);

  return new ApiResponse(200, null, 'Password changed successfully. Please log in again.').send(res);
});

// ---------- Public ----------

const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.body;
  const record = await tokenService.consumeEmailVerificationToken(token);
  if (!record) throw ApiError.badRequest('This verification link is invalid or has expired.');

  await User.findByIdAndUpdate(record.user, { isEmailVerified: true });
  return new ApiResponse(200, null, 'Email verified successfully.').send(res);
});

// ---------- User (requires login) ----------

const resendVerificationEmail = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (user.isEmailVerified) {
    return new ApiResponse(200, null, 'Email is already verified.').send(res);
  }
  const rawToken = await tokenService.createEmailVerificationToken(user._id);
  const verifyUrl = `${process.env.CLIENT_URL}/verify-email?token=${rawToken}`;
  const { subject, html } = templates.verifyEmail(user.name, verifyUrl);
  await sendEmail({ to: user.email, subject, html });
  return new ApiResponse(200, null, 'Verification email sent.').send(res);
});

export {
  register,
  login,
  refresh,
  logout,
  logoutAllDevices,
  getMe,
  updateMe,
  forgotPassword,
  resetPassword,
  changePassword,
  verifyEmail,
  resendVerificationEmail,
};
