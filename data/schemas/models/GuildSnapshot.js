import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const ChannelSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    type: { type: Number, required: true }, // Discord ChannelType
    parentId: { type: String, default: null },
    parentName: { type: String, default: null },
    position: { type: Number, default: 0 },
  },
  { _id: false },
);

const RoleSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    color: { type: Number, default: 0 },
    position: { type: Number, default: 0 },
    managed: { type: Boolean, default: false },
    hoist: { type: Boolean, default: false },
  },
  { _id: false },
);

const GuildSnapshotSchema = new Schema(
  {
    guildId: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: '' },
    iconUrl: { type: String, default: null },
    memberCount: { type: Number, default: 0 },
    channels: { type: [ChannelSchema], default: [] },
    roles: { type: [RoleSchema], default: [] },
    updatedAt: { type: Date, default: Date.now, index: true },
  },
  { minimize: false },
);

export const GuildSnapshot = model('GuildSnapshot', GuildSnapshotSchema);