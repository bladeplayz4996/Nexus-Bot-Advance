import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const QuestionSchema = new Schema(
  {
    label: { type: String, required: true },
    placeholder: { type: String, default: '' },
    style: { type: String, enum: ['short', 'paragraph'], default: 'short' },
    required: { type: Boolean, default: true },
    maxLength: { type: Number, default: 1000 },
  },
  { _id: false },
);

const FormSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },

    panelChannelId: { type: String, default: null },
    panelMessageId: { type: String, default: null },
    reviewChannelId: { type: String, required: true },

    questions: { type: [QuestionSchema], default: [] }, // max 5 enforced at creation
    allowedRoles: { type: [String], default: [] },
    maxSubmissionsPerUser: { type: Number, default: 1 },

    submitLabel: { type: String, default: 'Open Form' },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true, minimize: false },
);

FormSchema.index({ guildId: 1, name: 1 }, { unique: true });

export const Form = model('Form', FormSchema);