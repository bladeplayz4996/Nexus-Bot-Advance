/**
 * Nexus — social_feeds_feature.js
 *
 * YouTube / Twitch / RSS notifications. Uses official APIs where required and
 * the rss-parser library for feeds without APIs. Every fetch and send is
 * guarded: API failures log and continue, never crash the scheduler.
 */

import axios from 'axios';
import Parser from 'rss-parser';
import { EmbedBuilder } from 'discord.js';
import { SocialFeed } from '../../data/schemas/models/SocialFeed.js';
import { logger } from '../global_addons/error_logger.js';

const RSS = new Parser({ timeout: 10_000 });

// ────────────────────────────────────────────────────────────
// Twitch app-token cache
// ────────────────────────────────────────────────────────────

let twitchToken = { token: null, expiresAt: 0 };

async function getTwitchToken() {
  if (twitchToken.token && Date.now() < twitchToken.expiresAt - 60_000) {
    return twitchToken.token;
  }
  const clientId = process.env.TWITCH_CLIENT_ID;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error('Twitch credentials not configured');

  const res = await axios.post('https://id.twitch.tv/oauth2/token', null, {
    params: {
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'client_credentials',
    },
    timeout: 10_000,
  });

  twitchToken = {
    token: res.data.access_token,
    expiresAt: Date.now() + (res.data.expires_in ?? 3600) * 1000,
  };
  return twitchToken.token;
}

// ────────────────────────────────────────────────────────────
// Platform fetchers
// ────────────────────────────────────────────────────────────

async function fetchYouTubeLatest(channelId) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) throw new Error('YOUTUBE_API_KEY not set');

  const chRes = await axios.get('https://www.googleapis.com/youtube/v3/channels', {
    params: { part: 'contentDetails,snippet', id: channelId, key: apiKey },
    timeout: 10_000,
  });
  const channel = chRes.data?.items?.[0];
  if (!channel) throw new Error('YouTube channel not found');
  const uploadsPlaylist = channel.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsPlaylist) throw new Error('YouTube channel has no uploads playlist');

  const plRes = await axios.get('https://www.googleapis.com/youtube/v3/playlistItems', {
    params: {
      part: 'snippet,contentDetails',
      playlistId: uploadsPlaylist,
      maxResults: 1,
      key: apiKey,
    },
    timeout: 10_000,
  });

  const latest = plRes.data?.items?.[0];
  if (!latest) return null;
  const videoId = latest.contentDetails?.videoId;
  if (!videoId) return null;

  return {
    id: videoId,
    title: latest.snippet?.title ?? 'Untitled',
    url: `https://www.youtube.com/watch?v=${videoId}`,
    thumbnail: latest.snippet?.thumbnails?.high?.url ?? latest.snippet?.thumbnails?.medium?.url ?? null,
    publishedAt: latest.snippet?.publishedAt,
    author: latest.snippet?.channelTitle ?? channel.snippet?.title ?? 'YouTube',
    channelName: channel.snippet?.title ?? 'YouTube',
  };
}

async function fetchTwitchLive(channelLogin) {
  const token = await getTwitchToken();
  const clientId = process.env.TWITCH_CLIENT_ID;

  const res = await axios.get('https://api.twitch.tv/helix/streams', {
    params: { user_login: channelLogin },
    headers: { 'Client-ID': clientId, Authorization: `Bearer ${token}` },
    timeout: 10_000,
  });

  const stream = res.data?.data?.[0];
  if (!stream) return { isLive: false, channelLogin };
  return {
    isLive: true,
    id: stream.id,
    title: stream.title,
    url: `https://twitch.tv/${channelLogin}`,
    thumbnail: stream.thumbnail_url?.replace('{width}', '640').replace('{height}', '360') ?? null,
    viewerCount: stream.viewer_count,
    gameName: stream.game_name,
    startedAt: stream.started_at,
    author: stream.user_name,
    channelLogin,
  };
}

async function fetchRssLatest(feedUrl) {
  const feed = await RSS.parseURL(feedUrl);
  const items = feed.items ?? [];
  if (items.length === 0) return null;
  const latest = items[0];
  const id = latest.guid ?? latest.link ?? latest.title;
  if (!id) return null;
  return {
    id: String(id),
    title: latest.title ?? 'Untitled',
    url: latest.link ?? null,
    publishedAt: latest.isoDate ?? latest.pubDate ?? null,
    author: feed.title ?? new URL(feedUrl).hostname,
    description: (latest.contentSnippet ?? '').slice(0, 300) || null,
    feedTitle: feed.title ?? null,
  };
}

// ────────────────────────────────────────────────────────────
// Message builders
// ────────────────────────────────────────────────────────────

function buildYouTubeEmbed(data) {
  const embed = new EmbedBuilder()
    .setTitle(`🎬 ${data.title}`)
    .setURL(data.url)
    .setColor('#FF0000')
    .setFooter({ text: `YouTube • ${data.channelName}` });
  if (data.thumbnail) embed.setImage(data.thumbnail);
  if (data.publishedAt) embed.setTimestamp(new Date(data.publishedAt));
  return embed;
}

function buildTwitchLiveEmbed(data) {
  const embed = new EmbedBuilder()
    .setTitle(`🔴 LIVE — ${data.title}`)
    .setURL(data.url)
    .setColor('#9146FF')
    .addFields(
      { name: 'Game', value: data.gameName || '—', inline: true },
      { name: 'Viewers', value: String(data.viewerCount ?? 0), inline: true },
    )
    .setFooter({ text: `Twitch • ${data.author}` });
  if (data.thumbnail) embed.setImage(data.thumbnail);
  if (data.startedAt) embed.setTimestamp(new Date(data.startedAt));
  return embed;
}

function buildTwitchOfflineEmbed(data) {
  return new EmbedBuilder()
    .setTitle(`⚫ ${data.author ?? data.channelLogin} is offline`)
    .setColor('#4B5563');
}

function buildRssEmbed(data) {
  const embed = new EmbedBuilder()
    .setTitle(`📰 ${data.title}`)
    .setColor('#8B5CF6')
    .setFooter({ text: data.feedTitle ?? data.author });
  if (data.url) embed.setURL(data.url);
  if (data.description) embed.setDescription(data.description);
  if (data.publishedAt) embed.setTimestamp(new Date(data.publishedAt));
  return embed;
}

// ────────────────────────────────────────────────────────────
// Per-feed poll
// ────────────────────────────────────────────────────────────

async function pollFeed(client, feed) {
  const guild = client.guilds.cache.get(feed.guildId);
  if (!guild) return { skipped: true };

  const channel = guild.channels.cache.get(feed.channelId);
  if (!channel?.isTextBased?.()) return { skipped: true };

  const now = new Date();

  try {
    if (feed.platform === 'youtube') {
      const data = await fetchYouTubeLatest(feed.sourceId);
      if (!data) return { empty: true };
      if (feed.lastSeenId === data.id) return { unchanged: true };

      // Skip the very first poll to avoid re-posting backlog
      if (feed.lastSeenId === null) {
        await SocialFeed.updateOne(
          { _id: feed._id },
          { $set: { lastSeenId: data.id, lastPolledAt: now, lastError: null, sourceName: data.channelName } },
        );
        return { initialized: true };
      }

      await channel.send({ embeds: [buildYouTubeEmbed(data)] });
      await SocialFeed.updateOne(
        { _id: feed._id },
        { $set: { lastSeenId: data.id, lastPolledAt: now, lastError: null, sourceName: data.channelName } },
      );
      return { posted: true };
    }

    if (feed.platform === 'twitch') {
      const data = await fetchTwitchLive(feed.sourceId);
      const wasLive = !!feed.isLive;

      if (data.isLive && !wasLive) {
        await channel.send({ embeds: [buildTwitchLiveEmbed(data)] });
        await SocialFeed.updateOne(
          { _id: feed._id },
          {
            $set: {
              isLive: true,
              lastSeenId: data.id,
              lastPolledAt: now,
              lastError: null,
              sourceName: data.author ?? feed.sourceId,
            },
          },
        );
        return { posted: true };
      }

      if (!data.isLive && wasLive) {
        // Optional: post an "offline" note. Only if configured on the feed.
        if (feed.message?.postOffline) {
          await channel.send({ embeds: [buildTwitchOfflineEmbed(data)] });
        }
        await SocialFeed.updateOne(
          { _id: feed._id },
          { $set: { isLive: false, lastPolledAt: now, lastError: null } },
        );
        return { wentOffline: true };
      }

      await SocialFeed.updateOne(
        { _id: feed._id },
        { $set: { lastPolledAt: now, lastError: null } },
      );
      return { unchanged: true };
    }

    if (feed.platform === 'rss') {
      const data = await fetchRssLatest(feed.sourceId);
      if (!data) return { empty: true };
      if (feed.lastSeenId === data.id) return { unchanged: true };

      if (feed.lastSeenId === null) {
        await SocialFeed.updateOne(
          { _id: feed._id },
          { $set: { lastSeenId: data.id, lastPolledAt: now, lastError: null, sourceName: data.feedTitle ?? feed.sourceId } },
        );
        return { initialized: true };
      }

      await channel.send({ embeds: [buildRssEmbed(data)] });
      await SocialFeed.updateOne(
        { _id: feed._id },
        { $set: { lastSeenId: data.id, lastPolledAt: now, lastError: null, sourceName: data.feedTitle ?? feed.sourceId } },
      );
      return { posted: true };
    }

    return { unknownPlatform: true };
  } catch (error) {
    const msg = error?.message ?? String(error);
    await SocialFeed.updateOne(
      { _id: feed._id },
      { $set: { lastPolledAt: now, lastError: msg.slice(0, 500) } },
    ).catch(() => {});
    logger.warn({ err: error, guildId: feed.guildId, feedId: String(feed._id), platform: feed.platform }, 'Social feed poll failed');
    return { error: msg };
  }
}

// ────────────────────────────────────────────────────────────
// Scheduler entry
// ────────────────────────────────────────────────────────────

export async function tick(client) {
  const feeds = await SocialFeed.find({ enabled: true }).lean();
  for (const feed of feeds) {
    await pollFeed(client, feed);
  }
}

// ────────────────────────────────────────────────────────────
// Validation + CRUD
// ────────────────────────────────────────────────────────────

const YOUTUBE_ID_RE = /^UC[\w-]{22}$/;
const TWITCH_LOGIN_RE = /^[a-zA-Z0-9_]{3,25}$/;

export async function validateSource(platform, source) {
  const trimmed = String(source ?? '').trim();
  if (!trimmed) throw new Error('Source is empty.');

  if (platform === 'youtube') {
    if (!YOUTUBE_ID_RE.test(trimmed)) {
      throw new Error('YouTube source must be a channel ID (starts with "UC", 24 chars). Get it from the channel URL.');
    }
    // Verify with API (best effort — will skip on missing key)
    if (process.env.YOUTUBE_API_KEY) {
      const res = await axios.get('https://www.googleapis.com/youtube/v3/channels', {
        params: { part: 'snippet', id: trimmed, key: process.env.YOUTUBE_API_KEY },
        timeout: 10_000,
      }).catch(() => null);
      const channel = res?.data?.items?.[0];
      if (!channel) throw new Error('YouTube channel not found.');
      return { sourceId: trimmed, sourceName: channel.snippet?.title ?? trimmed };
    }
    return { sourceId: trimmed, sourceName: trimmed };
  }

  if (platform === 'twitch') {
    if (!TWITCH_LOGIN_RE.test(trimmed)) {
      throw new Error('Twitch source must be a valid login (letters/numbers/underscores, 3–25 chars).');
    }
    return { sourceId: trimmed.toLowerCase(), sourceName: trimmed };
  }

  if (platform === 'rss') {
    try {
      const u = new URL(trimmed);
      if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
    } catch {
      throw new Error('RSS source must be a valid http(s) URL.');
    }
    return { sourceId: trimmed, sourceName: trimmed };
  }

  throw new Error(`Unknown platform: ${platform}`);
}

export async function createFeed({ guildId, platform, source, channelId, createdBy }) {
  const validated = await validateSource(platform, source);
  const existing = await SocialFeed.findOne({
    guildId, platform, sourceId: validated.sourceId,
  });
  if (existing) throw new Error('That feed is already configured on this server.');

  return SocialFeed.create({
    guildId,
    platform,
    sourceId: validated.sourceId,
    sourceName: validated.sourceName,
    channelId,
    createdBy: createdBy ?? null,
  });
}

export async function listFeeds(guildId) {
  return SocialFeed.find({ guildId }).sort({ platform: 1, createdAt: 1 }).lean();
}

export async function removeFeed(guildId, feedId) {
  return SocialFeed.deleteOne({ guildId, _id: feedId });
}

export async function toggleFeed(guildId, feedId) {
  const feed = await SocialFeed.findOne({ guildId, _id: feedId });
  if (!feed) return null;
  feed.enabled = !feed.enabled;
  await feed.save();
  return feed;
}