import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const TicketSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    ticketNumber: { type: Number, required: true },
    channelId: { type: String, default: null },

    openerId: { type: String, required: true, index: true },
    openerTag: { type: String, default: '' },

    category: { type: String, default: 'general' },
    status: {
      type: String,
      enum: ['open', 'closed', 'reopened', 'deleted'],
      default: 'open',
    },
    claimedBy: { type: String, default: null },

    transcriptUrl: { type: String, default: null },
    closeReason: { type: String, default: null },
    closedAt: { type: Date, default: null },
    closedBy: { type: String, default: null },

    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false },
);

TicketSchema.index({ guildId: 1, ticketNumber: 1 }, { unique: true });
TicketSchema.index({ guildId: 1, status: 1 });

export const Ticket = model('Ticket', TicketSchema);