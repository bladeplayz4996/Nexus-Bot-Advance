import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const VerificationSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    token: { type: String, required: true, unique: true },

    method: { type: String, enum: ['instant', 'captcha', 'button'], default: 'button' },
    captchaAnswer: { type: String, default: null },
    attempts: { type: Number, default: 0 },

    status: { type: String, enum: ['pending', 'verified', 'expired'], default: 'pending' },
    expiresAt: { type: Date, required: true, index: true },
    verifiedAt: { type: Date, default: null },
  },
  { timestamps: true, minimize: false },
);

VerificationSchema.index({ guildId: 1, userId: 1, status: 1 });

export const Verification = model('Verification', VerificationSchema);