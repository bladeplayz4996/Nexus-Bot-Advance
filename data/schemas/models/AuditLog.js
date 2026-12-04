import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const AuditLogSchema = new Schema(
  {
    guildId: { type: String, default: null, index: true },
    userId: { type: String, default: null, index: true },
    userTag: { type: String, default: '' },

    source: {
      type: String,
      enum: ['bot', 'dashboard', 'system'],
      default: 'bot',
    },
    action: { type: String, required: true }, // e.g. 'config.update', 'moderation.ban'
    target: { type: String, default: null },   // affected entity ID
    metadata: { type: Schema.Types.Mixed, default: {} },
    ip: { type: String, default: null },       // only for dashboard actions
  },
  { timestamps: true },
);

AuditLogSchema.index({ guildId: 1, createdAt: -1 });
AuditLogSchema.index({ action: 1, createdAt: -1 });

export const AuditLog = model('AuditLog', AuditLogSchema);