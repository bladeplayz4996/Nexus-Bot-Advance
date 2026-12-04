import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const BackupSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    type: {
      type: String,
      enum: ['manual', 'scheduled', 'pre-restore'],
      default: 'manual',
    },
    createdBy: { type: String, default: null },

    payload: { type: Schema.Types.Mixed, required: true },
    sizeBytes: { type: Number, default: 0 },
  },
  { timestamps: true, minimize: false },
);

BackupSchema.index({ guildId: 1, createdAt: -1 });

export const Backup = model('Backup', BackupSchema);