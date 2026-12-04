import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const PermitSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    kind: { type: String, enum: ['user', 'role', 'rescue_key'], required: true },
    targetId: { type: String, required: true }, // userId, roleId, or rescueKey string
    note: { type: String, default: '' },
    createdBy: { type: String, default: null },
  },
  { timestamps: true, minimize: false },
);

PermitSchema.index({ guildId: 1, kind: 1, targetId: 1 }, { unique: true });

export const Permit = model('Permit', PermitSchema);