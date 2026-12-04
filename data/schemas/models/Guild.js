import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const GuildSchema = new Schema(
  {
    guildId: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: '' },
    iconUrl: { type: String, default: null },
    botPresent: { type: Boolean, default: true, index: true },

    prefix: { type: String, default: '!' },
    language: { type: String, default: 'en' },
    timezone: { type: String, default: 'UTC' },

    dashboard: {
      accessMode: {
        type: String,
        enum: ['owner', 'admins', 'roles'],
        default: 'admins',
      },
      staffRoles: { type: [String], default: [] },
      adminRoles: { type: [String], default: [] },
    },

    features: { type: Schema.Types.Mixed, default: {} },
    commandSettings: { type: Schema.Types.Mixed, default: {} },

    counters: {
      caseId: { type: Number, default: 0 },
      ticketNumber: { type: Number, default: 0 },
    },
  },
  { timestamps: true, minimize: false },
);

export const Guild = model('Guild', GuildSchema);