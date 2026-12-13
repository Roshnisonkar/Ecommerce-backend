import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: String, enum: ['razorpay', 'stripe', 'cod', 'manual'], required: true },
    providerPaymentId: { type: String },
    providerOrderId: { type: String },
    method: { type: String, enum: ['card', 'upi', 'netbanking', 'wallet', 'cod'], required: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['created', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded'],
      default: 'created',
    },
    failureReason: { type: String },
    refundedAmount: { type: Number, default: 0 },
    rawResponse: { type: mongoose.Schema.Types.Mixed, select: false },
  },
  { timestamps: true }
);

paymentSchema.index({ status: 1 });

export default mongoose.model('Payment', paymentSchema);
