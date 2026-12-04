/**
 * Nexus — honeypot_feature.js
 *
 * Trap channel — any non-exempt message in the configured channel triggers
 * a configured action (default: ban).
 *
 * Config (features.honeypot.config):
 *   channelId: string
 *   action: 'delete' | 'kick' | 'timeout' | 'ban'
 *   timeoutMs: number
 *   exemptRoles: string[]
 */

import { PermissionsBitField } from 'discord.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { createCase, sendModLog } from './moderation_feature.js';
import { logger } from '../global_addons/error_logger.js';

export async function handleMessage(message) {
  if (!message.guild || message.author.bot || message.system) return;

  const doc = await getGuildConfig(message.guild.id).catch(() => null);
  const cfg = doc?.features?.honeypot;
  if (!cfg?.enabled) return;
  if (cfg.config?.channelId !== message.channel.id) return;

  const member = message.member;
  if (!member) return;
  if (member.id === message.guild.ownerId) return;
  if (member.permissions.has(PermissionsBitField.Flags.Administrator)) return;
  if ((cfg.config?.exemptRoles ?? []).some((id) => member.roles.cache.has(id))) return;

  const action = cfg.config?.action ?? 'ban';
  const reason = `Honeypot trap triggered in #${message.channel.name}`;
  const moderator = {
    id: message.client.user.id,
    tag: message.client.user.tag,
    username: message.client.user.username,
  };

  await message.delete().catch(() => {});

  let modCase = null;
  try {
    if (action === 'kick') {
      await member.kick(reason).catch(() => {});
      modCase = await createCase({ guildId: message.guild.id, type: 'kick', target: message.author, moderator, reason });
    } else if (action === 'timeout') {
      const ms = cfg.config?.timeoutMs ?? 10 * 60_000;
      await member.timeout(ms, reason).catch(() => {});
      modCase = await createCase({ guildId: message.guild.id, type: 'timeout', target: message.author, moderator, reason, duration: ms });
    } else if (action === 'ban') {
      await message.guild.members.ban(message.author.id, { reason }).catch(() => {});
      modCase = await createCase({ guildId: message.guild.id, type: 'ban', target: message.author, moderator, reason });
    }
  } catch (error) {
    logger.warn({ err: error, guildId: message.guild.id, userId: message.author.id }, 'Honeypot action failed');
  }

  if (modCase) await sendModLog(message.guild, modCase);

  const logChannelId = cfg.config?.logChannelId ?? doc?.features?.logs?.config?.channels?.moderation;
  if (logChannelId) {
    const log = message.guild.channels.cache.get(logChannelId);
    if (log?.isTextBased?.()) {
      await log.send(
        `🍯 **Honeypot triggered** by <@${message.author.id}> in <#${message.channel.id}>. Action: ${action}.`,
      ).catch(() => {});
    }
  }
}