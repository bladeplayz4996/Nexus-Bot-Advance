/**
 * Nexus — snapshot_sync.js
 *
 * Builds and upserts the GuildSnapshot document from a live Discord guild.
 * Called by the bot on events. Never called by the API.
 */

import { ChannelType } from 'discord.js';
import { GuildSnapshot } from './models/GuildSnapshot.js';
import { logger } from '../../bot/global_addons/error_logger.js';

const CATEGORY_ORDER = {
  [ChannelType.GuildText]: 0,
  [ChannelType.GuildAnnouncement]: 1,
  [ChannelType.GuildVoice]: 2,
  [ChannelType.GuildStageVoice]: 3,
  [ChannelType.GuildForum]: 4,
  [ChannelType.GuildCategory]: -1,
};

export async function upsertSnapshot(guild) {
  if (!guild) return null;

  const channels = [...guild.channels.cache.values()]
    .map((c) => ({
      id: c.id,
      name: c.name ?? '',
      type: c.type,
      parentId: c.parentId ?? null,
      parentName: c.parent?.name ?? null,
      position: (c.rawPosition ?? c.position ?? 0) + (CATEGORY_ORDER[c.type] ?? 0),
    }))
    .sort((a, b) => a.position - b.position);

  const roles = [...guild.roles.cache.values()]
    .filter((r) => r.id !== guild.id) // exclude @everyone
    .map((r) => ({
      id: r.id,
      name: r.name,
      color: r.color,
      position: r.position,
      managed: r.managed,
      hoist: r.hoist,
    }))
    .sort((a, b) => b.position - a.position);

  const snapshot = {
    guildId: guild.id,
    name: guild.name,
    iconUrl: guild.iconURL({ size: 128 }),
    memberCount: guild.memberCount,
    channels,
    roles,
    updatedAt: new Date(),
  };

  try {
    const doc = await GuildSnapshot.findOneAndUpdate(
      { guildId: guild.id },
      { $set: snapshot },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    logger.debug({ guildId: guild.id, channels: channels.length, roles: roles.length }, 'Guild snapshot updated');
    return doc;
  } catch (err) {
    logger.error({ err, guildId: guild.id }, 'Failed to upsert guild snapshot');
    return null;
  }
}