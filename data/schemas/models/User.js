import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const UserSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    username: { type: String, default: '' },
    avatarUrl: { type: String, default: null },

    birthday: {
      day: { type: Number, min: 1, max: 31, default: null },
      month: { type: Number, min: 1, max: 12, default: null },
      year: { type: Number, default: null }, // optional
    },

    afk: {
      active: { type: Boolean, default: false },
      reason: { type: String, default: null },
      since: { type: Date, default: null },
    },

    preferences: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false },
);

export const User = model('User', UserSchema);