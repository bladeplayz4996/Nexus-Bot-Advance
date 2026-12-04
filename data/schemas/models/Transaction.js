import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const TransactionSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },

    type: {
      type: String,
      enum: [
        'credit', 'debit', 'transfer', 'purchase', 'sale',
        'daily', 'work', 'crime', 'rob', 'hunt', 'fish',
        'admin', 'fine', 'refund',
      ],
      required: true,
    },

    amount: { type: Number, required: true },
    currency: { type: String, default: 'coins' },
    balanceBefore: { type: Number, default: 0 },
    balanceAfter: { type: Number, default: 0 },

    fromUserId: { type: String, default: null },
    toUserId: { type: String, default: null },
    itemId: { type: Schema.Types.ObjectId, default: null },

    reason: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

TransactionSchema.index({ guildId: 1, userId: 1, createdAt: -1 });

export const Transaction = model('Transaction', TransactionSchema);