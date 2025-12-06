const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const otpSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
      default: () => `OTP_${nanoid(16)}`,
      index: true,
    },
    emailId: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: false, // Phone is optional
      trim: true,
    },
    emailCode: {
      type: String, // 6-digit
      required: true,
    },
    phoneCode: {
      type: String, // 6-digit
      required: false, // Only required if phone is provided
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    phoneVerified: {
      type: Boolean,
      default: false,
    },
    attemptsEmail: {
      type: Number,
      default: 0,
    },
    attemptsPhone: {
      type: Number,
      default: 0,
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 10 * 60 * 1000), // 10 min
      index: { expires: 0 }, // TTL index - document expires at expiresAt
    },
  },
  { timestamps: true }
);

// For quick lookup
otpSchema.index({ emailId: 1, phone: 1, sessionId: 1 });

const OTP = mongoose.model('OTP', otpSchema);
module.exports = OTP;