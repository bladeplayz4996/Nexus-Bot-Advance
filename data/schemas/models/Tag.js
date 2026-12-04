import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const TagSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    name: { type: String, required: true, lowercase: true, trim: true },
    payload: { type: Schema.Types.Mixed, required: true }, // { content, embeds }
    description: { type: String, default: '' },
    allowedRoles: { type: [String], default: [] },
    deniedRoles: { type: [String], default: [] },
    createdBy: { type: String, default: null },
    uses: { type: Number, default: 0 },
  },
  { timestamps: true, minimize: false },
);

TagSchema.index({ guildId: 1, name: 1 }, { unique: true });

export const Tag = model('Tag', TagSchema);