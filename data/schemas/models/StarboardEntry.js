import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const StarboardEntrySchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    sourceChannelId: { type: String, required: true },
    sourceMessageId: { type: String, required: true },
    starboardChannelId: { type: String, required: true },
    starboardMessageId: { type: String, required: true },

    authorId: { type: String, required: true },
    stars: { type: Number, default: 0 },
    reactedBy: { type: [String], default: [] },
  },
  { timestamps: true },
);

StarboardEntrySchema.index({ guildId: 1, sourceMessageId: 1 }, { unique: true });

export const StarboardEntry = model('StarboardEntry', StarboardEntrySchema);