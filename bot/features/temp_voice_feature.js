/**
 * Nexus — temp_voice_feature.js
 *
 * Join-to-create temporary voice channels and voice↔text linking.
 *
 * Temp voice config: features.temp_voice.config = { lobbyChannelId, categoryId, nameFormat }
 * Voice-text link config: features.voice_text_link.config = { links: [{ voiceChannelId, textChannelId }] }
 */

import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { parseString } from '../global_addons/variable_parser.js';
import { logger } from '../global_addons/error_logger.js';

const TEMP_CHANNELS = new Map(); // channelId -> ownerUserId
const LINKED_ACCESS = new Map(); // `${textChannelId}:${userId}` -> true

// ────────────────────────────────────────────────────────────
// Temp voice
// ────────────────────────────────────────────────────────────

async function createTempChannel(member, cfg) {
  const guild = member.guild;
  const nameFormat = cfg.nameFormat ?? '{user.nick}\'s VC';
  const ctx = { user: member.user, member, guild, voiceChannel: null, botName: guild.client.user?.username };
  const name = parseString(nameFormat, ctx, 'temp_voice').slice(0, 100) || `${member.user.username}'s VC`;

  const channel = await guild.channels.create({
    name,
    type: ChannelType.GuildVoice,
    parent: cfg.categoryId ?? undefined,
    permissionOverwrites: [
      { id: guild.id, allow: [PermissionFlagsBits.Connect] },
      {
        id: member.id,
        allow: [
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.MoveMembers,
        ],
      },
    ],
    reason: 'Temp voice channel',
  });

  TEMP_CHANNELS.set(channel.id, member.id);
  await member.voice.setChannel(channel).catch(() => {});

  try {
    await channel.send(`Temporary channel for <@${member.id}>. It will delete when empty.`).catch(() => {});
  } catch { /* voice channels don't accept messages in some cases */ }

  return channel;
}

async function deleteIfEmpty(guild, channelId) {
  const channel = guild.channels.cache.get(channelId);
  if (!channel) {
    TEMP_CHANNELS.delete(channelId);
    return;
  }
  if (channel.members.size === 0) {
    await channel.delete('Temp voice channel empty').catch(() => {});
    TEMP_CHANNELS.delete(channelId);
  }
}

// ────────────────────────────────────────────────────────────
// Voice-text linking
// ────────────────────────────────────────────────────────────

async function linkVoiceText(member, textChannelId) {
  const channel = member.guild.channels.cache.get(textChannelId);
  if (!channel?.isTextBased?.()) return;
  try {
    await channel.permissionOverwrites.edit(
      member.id,
      {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
      },
      { reason: 'Voice-text link' },
    );
    LINKED_ACCESS.set(`${textChannelId}:${member.id}`, true);
  } catch (error) {
    logger.warn({ err: error, guildId: member.guild.id, channelId: textChannelId }, 'Voice-text link failed');
  }
}

async function unlinkVoiceText(guild, userId, textChannelId) {
  const channel = guild.channels.cache.get(textChannelId);
  const key = `${textChannelId}:${userId}`;
  if (!LINKED_ACCESS.has(key)) return;
  LINKED_ACCESS.delete(key);
  if (!channel) return;
  try {
    await channel.permissionOverwrites.delete(userId, 'Voice-text unlink');
  } catch { /* ignore */ }
}

// ────────────────────────────────────────────────────────────
// Dispatch
// ────────────────────────────────────────────────────────────

export async function handleVoiceState(oldState, newState) {
  const guild = newState.guild ?? oldState.guild;
  if (!guild) return;

  const member = newState.member ?? oldState.member;
  if (!member) return;

  const doc = await getGuildConfig(guild.id).catch(() => null);
  if (!doc) return;

  // ── Temp voice: join-to-create ──────────────────────────
  const tempCfg = doc.features?.temp_voice;
  if (tempCfg?.enabled && tempCfg.config?.lobbyChannelId) {
    if (newState.channelId === tempCfg.config.lobbyChannelId && oldState.channelId !== newState.channelId) {
      const created = await createTempChannel(member, tempCfg.config).catch((err) => {
        logger.warn({ err, guildId: guild.id }, 'Temp voice channel create failed');
        return null;
      });
      if (created) return;
    }
    // Cleanup empty temp channel
    if (oldState.channelId && TEMP_CHANNELS.has(oldState.channelId) && oldState.channelId !== newState.channelId) {
      await deleteIfEmpty(guild, oldState.channelId).catch(() => {});
    }
  }

  // ── Voice-text linking ──────────────────────────────────
  const linkCfg = doc.features?.voice_text_link;
  if (linkCfg?.enabled && linkCfg.config?.links?.length) {
    const joinedLink = linkCfg.config.links.find((l) => l.voiceChannelId === newState.channelId);
    const leftLink = linkCfg.config.links.find((l) => l.voiceChannelId === oldState.channelId);

    if (joinedLink && joinedLink.textChannelId) {
      await linkVoiceText(member, joinedLink.textChannelId);
    }
    if (leftLink && leftLink.textChannelId) {
      await unlinkVoiceText(guild, member.id, leftLink.textChannelId);
    }
  }
}

/** On bot boot, verify tracked temp channels still exist; delete stale entries. */
export async function reconcileTempChannels(client) {
  for (const channelId of [...TEMP_CHANNELS.keys()]) {
    const channel = client.channels.cache.get(channelId);
    if (!channel) TEMP_CHANNELS.delete(channelId);
  }
}