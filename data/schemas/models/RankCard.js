import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const RankCardSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    backgroundUrl: { type: String, default: null },
    accentColor: { type: String, default: '#8B5CF6' },
    style: { type: String, enum: ['dark', 'light', 'gradient'], default: 'dark' },
  },
  { timestamps: true, minimize: false },
);

RankCardSchema.index({ guildId: 1, userId: 1 }, { unique: true });

export const RankCard = model('RankCard', RankCardSchema);