import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const FormSubmissionSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    formId: { type: Schema.Types.ObjectId, ref: 'Form', required: true, index: true },
    userId: { type: String, required: true, index: true },
    userTag: { type: String, default: '' },

    answers: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },

    reviewerChannelId: { type: String, default: null },
    reviewerMessageId: { type: String, default: null },

    reviewedBy: { type: String, default: null },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, default: null },
  },
  { timestamps: true, minimize: false },
);

FormSubmissionSchema.index({ guildId: 1, formId: 1, userId: 1, status: 1 });

export const FormSubmission = model('FormSubmission', FormSubmissionSchema);