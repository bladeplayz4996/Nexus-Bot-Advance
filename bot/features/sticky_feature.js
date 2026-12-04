/**
 * Nexus — sticky_feature.js
 *
 * Keeps a persistent message at the bottom of configured channels.
 * On each new message in a sticky channel, if the last repost was > 4s ago,
 * delete the previous sticky message and post a fresh one.
 */

import { getGuildConfig } from '../global_addons/config_manager.js';
import { renderMessage, buildDiscordPayload } from '../global_addons/embed_renderer.js';
import { logger, logError } from '../global_addons/error_logger.js';

const REPOST_THROTTLE_MS = 4_000;
const lastRepost = new Map(); // `${guildId}:${channelId}` → timestamp

function keyOf(guildId, channelId) {
  return `${guildId}:${channelId}`;
}

function buildCtx(message) {
  return {
    user: message.author,
    member: message.member,
    guild: message.guild,
    channel: message.channel,
    botName: message.client.user?.username,
  };
}

export async function handleMessage(message) {
  if (!message.guild || message.author.bot) return;

  const doc = await getGuildConfig(message.guild.id).catch(() => null);
  if (!doc) return;

  const feature = doc.features?.sticky;
  if (!feature?.enabled) return;

  const stickies = feature.config?.messages ?? [];
  const sticky = stickies.find((s) => s.channelId === message.channel.id);
  if (!sticky) return;

  const key = keyOf(message.guild.id, message.channel.id);
  const now = Date.now();
  if (now - (lastRepost.get(key) ?? 0) < REPOST_THROTTLE_MS) return;
  lastRepost.set(key, now);

  // Delete old sticky if present
  if (sticky.messageId) {
    try {
      const old = await message.channel.messages.fetch(sticky.messageId).catch(() => null);
      if (old) await old.delete().catch(() => {});
    } catch { /* ignore */ }
  }

  const { payload, validation } = renderMessage(sticky.payload, buildCtx(message), 'sticky');
  if (!validation.valid) {
    logError(new Error('Sticky payload invalid'), {
      action: 'sticky.handleMessage',
      guildId: message.guild.id,
      channelId: message.channel.id,
      errors: validation.errors,
    });
    return;
  }

  try {
    const sent = await message.channel.send(buildDiscordPayload(payload));
    sticky.messageId = sent.id;
  } catch (error) {
    logger.warn({ err: error, guildId: message.guild.id }, 'Sticky repost failed');
  }
}