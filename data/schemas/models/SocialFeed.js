import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const SocialFeedSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    platform: { type: String, enum: ['youtube', 'twitch', 'rss'], required: true },
    sourceId: { type: String, required: true },     // channel ID / login / feed URL
    sourceName: { type: String, default: '' },
    channelId: { type: String, required: true },    // Discord channel to post to

    lastSeenId: { type: String, default: null },    // last posted video/item guid
    isLive: { type: Boolean, default: false },      // twitch live state
    lastPolledAt: { type: Date, default: null },
    lastError: { type: String, default: null },

    message: { type: Schema.Types.Mixed, default: null }, // optional custom payload
    enabled: { type: Boolean, default: true },
    createdBy: { type: String, default: null },
  },
  { timestamps: true, minimize: false },
);

SocialFeedSchema.index({ guildId: 1, platform: 1 });
SocialFeedSchema.index({ guildId: 1, platform: 1, sourceId: 1 }, { unique: true });

export const SocialFeed = model('SocialFeed', SocialFeedSchema);