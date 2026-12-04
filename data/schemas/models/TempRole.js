import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const TempRoleSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    roleId: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: true },
    grantedBy: { type: String, default: null },
  },
  { timestamps: true, minimize: false },
);

TempRoleSchema.index({ guildId: 1, userId: 1, roleId: 1 }, { unique: true });
TempRoleSchema.index({ expiresAt: 1 });

export const TempRole = model('TempRole', TempRoleSchema);