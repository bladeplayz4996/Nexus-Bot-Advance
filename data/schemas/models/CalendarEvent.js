import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const CalendarEventSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    startsAt: { type: Date, required: true, index: true },

    channelId: { type: String, default: null },      // announcement channel
    announcementMessageId: { type: String, default: null },
    announcedAt: { type: Date, default: null },

    reminders: { type: [Number], default: [] },      // minutes before start
    sentReminders: { type: [Number], default: [] },  // minutes already sent

    payload: { type: Schema.Types.Mixed, default: null }, // optional custom embed
    createdBy: { type: String, default: null },
    cancelled: { type: Boolean, default: false },
  },
  { timestamps: true, minimize: false },
);

CalendarEventSchema.index({ guildId: 1, startsAt: 1 });

export const CalendarEvent = model('CalendarEvent', CalendarEventSchema);