import nodemailer from 'nodemailer';
import logger from '../config/logger.js';

let transporter;

const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
};

const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const info = await getTransporter().sendMail({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      html,
      text: text || html?.replace(/<[^>]+>/g, ''),
    });
    logger.info({ messageId: info.messageId, to }, 'Email sent');
    return info;
  } catch (err) {
    logger.error({ err, to, subject }, 'Failed to send email');
    // Do not throw — email failures should not break the main request flow
    return null;
  }
};

const templates = {
  welcome: (name) => ({
    subject: 'Welcome to our store!',
    html: `<p>Hi ${name},</p><p>Thanks for creating an account. Start exploring our latest collections today.</p>`,
  }),
  verifyEmail: (name, verifyUrl) => ({
    subject: 'Verify your email address',
    html: `<p>Hi ${name},</p><p>Please verify your email by clicking the link below. This link expires in 24 hours.</p><p><a href="${verifyUrl}">${verifyUrl}</a></p>`,
  }),
  resetPassword: (name, resetUrl) => ({
    subject: 'Reset your password',
    html: `<p>Hi ${name},</p><p>You requested a password reset. This link expires in 30 minutes.</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
  }),
  orderConfirmation: (name, order) => ({
    subject: `Order Confirmed — #${order.orderNumber}`,
    html: `<p>Hi ${name},</p><p>Your order <strong>#${order.orderNumber}</strong> has been placed successfully.</p><p>Total: ${order.pricing.total}</p><p>We will notify you once it ships.</p>`,
  }),
  orderStatusUpdate: (name, order) => ({
    subject: `Order #${order.orderNumber} — Status Update`,
    html: `<p>Hi ${name},</p><p>Your order <strong>#${order.orderNumber}</strong> status has been updated to <strong>${order.status}</strong>.</p>`,
  }),
  lowStockAlert: (productName, quantityAvailable) => ({
    subject: `Low stock alert: ${productName}`,
    html: `<p>${productName} is running low on stock. Quantity available: ${quantityAvailable}.</p>`,
  }),
};

export { sendEmail, templates };
