import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const ModerationCaseSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    caseId: { type: Number, required: true },

    type: {
      type: String,
      required: true,
      enum: ['ban', 'unban', 'softban', 'kick', 'timeout', 'unmute', 'warn', 'note'],
    },

    targetId: { type: String, required: true, index: true },
    targetTag: { type: String, default: '' },

    moderatorId: { type: String, required: true },
    moderatorTag: { type: String, default: '' },

    reason: { type: String, default: null, maxlength: 1024 },
    duration: { type: Number, default: null }, // ms, for timeout / temp-ban
    expiresAt: { type: Date, default: null },
    active: { type: Boolean, default: true },

    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false },
);

ModerationCaseSchema.index({ guildId: 1, caseId: 1 }, { unique: true });
ModerationCaseSchema.index({ guildId: 1, targetId: 1, type: 1 });
ModerationCaseSchema.index({ guildId: 1, expiresAt: 1, active: 1 });

export const ModerationCase = model('ModerationCase', ModerationCaseSchema);