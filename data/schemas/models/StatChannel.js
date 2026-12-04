import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const StatChannelSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    channelId: { type: String, required: true },
    type: { type: String, enum: ['members', 'online', 'boosts', 'bots', 'roles'], required: true },
    label: { type: String, default: '{count}' }, // must contain {count}
    lastValue: { type: Number, default: null },
    lastUpdatedAt: { type: Date, default: null },
    enabled: { type: Boolean, default: true },
    createdBy: { type: String, default: null },
  },
  { timestamps: true, minimize: false },
);

StatChannelSchema.index({ guildId: 1, channelId: 1 }, { unique: true });

export const StatChannel = model('StatChannel', StatChannelSchema);