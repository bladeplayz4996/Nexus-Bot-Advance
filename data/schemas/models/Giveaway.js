import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const GiveawaySchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    channelId: { type: String, required: true },
    messageId: { type: String, required: true, unique: true },

    prize: { type: String, required: true },
    winnerCount: { type: Number, default: 1, min: 1 },

    hostId: { type: String, required: true },
    endsAt: { type: Date, required: true },

    requirements: {
      roles: { type: [String], default: [] },
      minLevel: { type: Number, default: 0 },
      minAccountAgeDays: { type: Number, default: 0 },
    },

    entries: { type: [String], default: [] }, // userIds
    winners: { type: [String], default: [] },

    status: {
      type: String,
      enum: ['active', 'ended', 'cancelled'],
      default: 'active',
    },
    endedAt: { type: Date, default: null },
  },
  { timestamps: true, minimize: false },
);

GiveawaySchema.index({ guildId: 1, status: 1, endsAt: 1 });

export const Giveaway = model('Giveaway', GiveawaySchema);