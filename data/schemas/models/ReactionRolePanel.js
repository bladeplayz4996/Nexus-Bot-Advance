import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const OptionSchema = new Schema(
  {
    roleId: { type: String, required: true },
    label: { type: String, required: true },
    emoji: { type: String, default: null },
    description: { type: String, default: '' },
  },
  { _id: false },
);

const ReactionRolePanelSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    channelId: { type: String, required: true },
    messageId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    mode: { type: String, enum: ['single', 'multi', 'dropdown'], default: 'multi' },
    options: { type: [OptionSchema], default: [] },
    enabled: { type: Boolean, default: true },
    createdBy: { type: String, default: null },
  },
  { timestamps: true, minimize: false },
);

ReactionRolePanelSchema.index({ guildId: 1, channelId: 1 });

export const ReactionRolePanel = model('ReactionRolePanel', ReactionRolePanelSchema);