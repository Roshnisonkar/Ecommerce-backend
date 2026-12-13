import RefreshToken from '../models/RefreshToken.js';
import PasswordResetToken from '../models/PasswordResetToken.js';
import EmailVerificationToken from '../models/EmailVerificationToken.js';
import logger from '../config/logger.js';

/**
 * MongoDB TTL indexes already remove expired token docs automatically,
 * but this job also proactively removes revoked/used tokens that are
 * still within their TTL window, keeping collections lean.
 */
const cleanupTokens = async () => {
  try {
    const now = new Date();
    const [refreshRes, resetRes, verifyRes] = await Promise.all([
      RefreshToken.deleteMany({ $or: [{ revoked: true }, { expiresAt: { $lt: now } }] }),
      PasswordResetToken.deleteMany({ $or: [{ used: true }, { expiresAt: { $lt: now } }] }),
      EmailVerificationToken.deleteMany({ $or: [{ used: true }, { expiresAt: { $lt: now } }] }),
    ]);

    logger.info(
      {
        refreshTokensRemoved: refreshRes.deletedCount,
        resetTokensRemoved: resetRes.deletedCount,
        verifyTokensRemoved: verifyRes.deletedCount,
      },
      'Token cleanup job completed'
    );
  } catch (err) {
    logger.error({ err }, 'Token cleanup job failed');
  }
};

export default cleanupTokens;
