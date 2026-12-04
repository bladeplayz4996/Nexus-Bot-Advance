import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const EconomySchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },

    wallet: { type: Number, default: 0, min: 0 },
    bank: { type: Number, default: 0, min: 0 },

    cooldowns: { type: Schema.Types.Mixed, default: {} },

    stats: {
      totalEarned: { type: Number, default: 0 },
      totalSpent: { type: Number, default: 0 },
      crimesWon: { type: Number, default: 0 },
      crimesLost: { type: Number, default: 0 },
      robsWon: { type: Number, default: 0 },
      robsLost: { type: Number, default: 0 },
      dailyStreak: { type: Number, default: 0 },
      dailyBest: { type: Number, default: 0 },
    },
  },
  { timestamps: true, minimize: false },
);

EconomySchema.index({ guildId: 1, userId: 1 }, { unique: true });
EconomySchema.index({ guildId: 1, wallet: -1 });
EconomySchema.index({ guildId: 1, bank: -1 });

export const Economy = model('Economy', EconomySchema);