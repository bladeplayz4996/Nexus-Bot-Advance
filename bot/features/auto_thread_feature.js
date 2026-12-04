/**
 * Nexus — auto_thread_feature.js
 *
 * Creates threads automatically for new messages in configured channels.
 * Thread name is rendered from a template (default: author's display name).
 */

import { ChannelType, ThreadAutoArchiveDuration } from 'discord.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { parseString } from '../global_addons/variable_parser.js';
import { logger } from '../global_addons/error_logger.js';

const ARCHIVE_MAP = {
  60: ThreadAutoArchiveDuration.OneHour,
  1440: ThreadAutoArchiveDuration.OneDay,
  4320: ThreadAutoArchiveDuration.ThreeDays,
  10080: ThreadAutoArchiveDuration.OneWeek,
};

export async function handleMessage(message) {
  if (!message.guild || message.author.bot) return;
  if (message.channel.type !== ChannelType.GuildText) return;
  if (message.hasThread) return;

  const doc = await getGuildConfig(message.guild.id).catch(() => null);
  if (!doc) return;

  const feature = doc.features?.auto_threads;
  if (!feature?.enabled) return;

  const rules = feature.config?.threads ?? [];
  const rule = rules.find((r) => r.channelId === message.channel.id);
  if (!rule) return;

  const ctx = {
    user: message.author,
    member: message.member,
    guild: message.guild,
    channel: message.channel,
    botName: message.client.user?.username,
  };

  const rawName = rule.nameFormat ?? '{user.nick}';
  const threadName = parseString(rawName, ctx, 'auto_thread').slice(0, 100) || message.author.username;

  try {
    const thread = await message.startThread({
      name: threadName,
      autoArchiveDuration: ARCHIVE_MAP[rule.autoArchiveMinutes] ?? ThreadAutoArchiveDuration.OneDay,
      reason: 'Auto-thread',
    });
    logger.debug({ guildId: message.guild.id, channelId: message.channel.id, threadId: thread.id }, 'Auto-thread created');
  } catch (error) {
    logger.warn({ err: error, guildId: message.guild.id }, 'Auto-thread creation failed');
  }
}