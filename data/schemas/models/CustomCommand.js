import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const CustomCommandSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },

    aliases: { type: [String], default: [] },
    payload: { type: Schema.Types.Mixed, required: true }, // message payload

    cooldownMs: { type: Number, default: 3000, min: 0 },
    allowedRoles: { type: [String], default: [] },
    deniedRoles: { type: [String], default: [] },
    allowedChannels: { type: [String], default: [] },
    deniedChannels: { type: [String], default: [] },

    createdBy: { type: String, default: null },
    enabled: { type: Boolean, default: true },
    uses: { type: Number, default: 0 },
  },
  { timestamps: true, minimize: false },
);

CustomCommandSchema.index({ guildId: 1, name: 1 }, { unique: true });

export const CustomCommand = model('CustomCommand', CustomCommandSchema);