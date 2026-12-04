import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const QuarantineSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    roles: { type: [String], default: [] }, // roles held before quarantine
    reason: { type: String, default: null },
    quarantinedBy: { type: String, default: null },
    quarantinedUntil: { type: Date, default: null }, // null = until manual release
  },
  { timestamps: true, minimize: false },
);

QuarantineSchema.index({ guildId: 1, userId: 1 }, { unique: true });

export const Quarantine = model('Quarantine', QuarantineSchema);