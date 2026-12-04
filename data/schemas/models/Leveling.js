import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const LevelingSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },

    xp: { type: Number, default: 0, min: 0 },
    level: { type: Number, default: 0, min: 0 },
    totalXp: { type: Number, default: 0, min: 0 },

    lastXpAt: { type: Date, default: null },
    rewardsClaimed: { type: [Number], default: [] }, // levels whose role-reward already applied
  },
  { timestamps: true, minimize: false },
);

LevelingSchema.index({ guildId: 1, userId: 1 }, { unique: true });
LevelingSchema.index({ guildId: 1, totalXp: -1 });

export const Leveling = model('Leveling', LevelingSchema);