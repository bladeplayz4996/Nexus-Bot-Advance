/**
 * Nexus — stat_channels_feature.js
 *
 * Live counter channels (Members / Online / Boosts / Bots / Roles).
 * Discord rate-limits channel renames to ~2 per 10 minutes per channel;
 * we honor this with a per-channel MIN_UPDATE_INTERVAL.
 *
 * Delivered in STEP 12 — deferred from STEP 08 (Statistics Channels were in
 * the PART 04 dashboard spec but not STEP 08's completion list).
 */

import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { StatChannel } from '../../data/schemas/models/StatChannel.js';
import { logger } from '../global_addons/error_logger.js';

const MIN_UPDATE_INTERVAL_MS = 10 * 60_000; // 10 minutes per channel

const TYPE_LABELS = {
  members: 'Members',
  online: 'Online',
  boosts: 'Boosts',
  bots: 'Bots',
  roles: 'Roles',
};

async function computeValue(type, guild) {
  switch (type) {
    case 'members': return guild.memberCount;
    case 'online': {
      const members = guild.members.cache;
      return members.filter((m) => m.presence?.status && m.presence.status !== 'offline').size;
    }
    case 'boosts': return guild.premiumSubscriptionCount ?? 0;
    case 'bots': {
      const members = guild.members.cache;
      return members.filter((m) => m.user.bot).size;
    }
    case 'roles': return guild.roles.cache.size;
    default: return null;
  }
}

function buildChannelName(label, type, value) {
  const template = label || `${TYPE_LABELS[type] ?? 'Stat'}: {count}`;
  const rendered = template.replace('{count}', String(value));
  return rendered.slice(0, 100);
}

async function updateOne(client, stat) {
  const guild = client.guilds.cache.get(stat.guildId);
  if (!guild) return;

  const channel = guild.channels.cache.get(stat.channelId);
  if (!channel) return;
  if (channel.type !== ChannelType.GuildVoice && channel.type !== ChannelType.GuildStageVoice) return;

  // Rate limit guard
  if (stat.lastUpdatedAt && Date.now() - new Date(stat.lastUpdatedAt).getTime() < MIN_UPDATE_INTERVAL_MS) {
    return;
  }

  const value = await computeValue(stat.type, guild);
  if (value === null) return;

  const nextName = buildChannelName(stat.label, stat.type, value);
  if (channel.name === nextName) {
    await StatChannel.updateOne({ _id: stat._id }, { $set: { lastValue: value } }).catch(() => {});
    return;
  }

  try {
    await channel.setName(nextName, `Stat channel update (${stat.type})`);
    await StatChannel.updateOne(
      { _id: stat._id },
      { $set: { lastValue: value, lastUpdatedAt: new Date() } },
    );
  } catch (error) {
    logger.warn({ err: error, guildId: stat.guildId, channelId: stat.channelId }, 'Stat channel rename failed');
  }
}

export async function tick(client) {
  const stats = await StatChannel.find({ enabled: true }).lean();
  for (const stat of stats) {
    await updateOne(client, stat);
  }
}

// ────────────────────────────────────────────────────────────
// CRUD + creation helper
// ────────────────────────────────────────────────────────────

export async function createStatChannel({ guild, type, label, createdBy }) {
  if (!TYPE_LABELS[type]) throw new Error(`Unknown stat type: ${type}`);
  if (!guild.members.me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    throw new Error('Nexus lacks Manage Channels.');
  }

  // Create a private voice channel as the counter (locked from joins)
  const channel = await guild.channels.create({
    name: buildChannelName(label, type, 0),
    type: ChannelType.GuildVoice,
    permissionOverwrites: [
      { id: guild.id, deny: [PermissionFlagsBits.Connect] },
    ],
    reason: `Stat channel (${type}) created`,
  });

  return StatChannel.create({
    guildId: guild.id,
    channelId: channel.id,
    type,
    label: label || `${TYPE_LABELS[type]}: {count}`,
    createdBy: createdBy ?? null,
  });
}

export async function listStatChannels(guildId) {
  return StatChannel.find({ guildId }).lean();
}

export async function deleteStatChannel(guildId, channelId) {
  const doc = await StatChannel.findOneAndDelete({ guildId, channelId });
  if (!doc) return false;
  // Try to delete the channel too
  const guild = null; // caller resolves
  return !!doc;
}