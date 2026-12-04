import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const TemplateSchema = new Schema(
  {
    guildId: { type: String, default: null, index: true },
    name: { type: String, required: true },
    category: { type: String, default: 'general' }, // welcome, leave, announcement, giveaway...
    description: { type: String, default: '' },

    // { content, embeds, components } — Discord-ready payload shape
    payload: { type: Schema.Types.Mixed, required: true },

    isSystem: { type: Boolean, default: false },
    createdBy: { type: String, default: null },
  },
  { timestamps: true, minimize: false },
);

TemplateSchema.index({ guildId: 1, category: 1 });
TemplateSchema.index({ isSystem: 1 });

export const Template = model('Template', TemplateSchema);