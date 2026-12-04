/**
 * Nexus — logs_feature.js
 *
 * Event logging. Each event type has its own channel via
 * features.logs.config.channels.<type>, falling back to
 * features.logs.config.channelId. Missing channel = silent skip.
 */

import { AuditLogEvent } from 'discord.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { logger } from '../global_addons/error_logger.js';

async function resolveChannel(guild, type) {
  const doc = await getGuildConfig(guild.id).catch(() => null);
  const cfg = doc?.features?.logs;
  if (!cfg?.enabled) return null;
  const channelId = cfg.config?.channels?.[type] ?? cfg.config?.channelId;
  if (!channelId) return null;
  const channel = guild.channels.cache.get(channelId);
  if (!channel?.isTextBased?.()) return null;
  return channel;
}

async function safeSend(guild, type, payload) {
  const channel = await resolveChannel(guild, type);
  if (!channel) return;
  await channel.send(payload).catch((err) => logger.debug({ err }, 'Log send failed'));
}

const truncate = (s, n = 1024) => (s ?? '').length > n ? `${s.slice(0, n - 1)}…` : s || '*(empty)*';

// ────────────────────────────────────────────────────────────
// Moderation log channel helpers (used by moderation_feature)
// ────────────────────────────────────────────────────────────

export async function ensureModerationLogChannel(guild) {
  return resolveChannel(guild, 'moderation');
}

// ────────────────────────────────────────────────────────────
// Message logs
// ────────────────────────────────────────────────────────────

export async function logMessageDelete(message) {
  if (!message.guild || message.author?.bot) return;
  await safeSend(message.guild, 'messageDelete', {
    embeds: [{
      color: 0xEF4444,
      title: 'Message Deleted',
      description: `In <#${message.channel.id}> by <@${message.author?.id ?? 'unknown'}>`,
      fields: [{ name: 'Content', value: truncate(message.content) }],
      timestamp: new Date().toISOString(),
    }],
  });
}

export async function logMessageUpdate(oldMessage, newMessage) {
  if (!newMessage.guild || newMessage.author?.bot) return;
  if (oldMessage.content === newMessage.content) return;
  await safeSend(newMessage.guild, 'messageEdit', {
    embeds: [{
      color: 0xF59E0B,
      title: 'Message Edited',
      description: `In <#${newMessage.channel.id}> by <@${newMessage.author.id}> — [jump](${newMessage.url})`,
      fields: [
        { name: 'Before', value: truncate(oldMessage.content) },
        { name: 'After', value: truncate(newMessage.content) },
      ],
      timestamp: new Date().toISOString(),
    }],
  });
}

export async function logBulkDelete(messages, channel) {
  if (!channel.guild) return;
  const count = messages.size ?? messages.length;
  await safeSend(channel.guild, 'bulkDelete', {
    embeds: [{
      color: 0xEF4444,
      title: 'Bulk Message Delete',
      description: `${count} message(s) deleted in <#${channel.id}>`,
      timestamp: new Date().toISOString(),
    }],
  });
}

// ────────────────────────────────────────────────────────────
// Member logs
// ────────────────────────────────────────────────────────────

export async function logMemberJoin(member) {
  await safeSend(member.guild, 'joinLeave', {
    embeds: [{
      color: 0x22C55E,
      title: 'Member Joined',
      description: `${member.user.tag} (<@${member.id}>)`,
      thumbnail: { url: member.user.displayAvatarURL({ size: 128 }) },
      fields: [{ name: 'Account created', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true }],
      timestamp: new Date().toISOString(),
    }],
  });
}

export async function logMemberLeave(member) {
  if (!member.guild) return;
  await safeSend(member.guild, 'joinLeave', {
    embeds: [{
      color: 0xEF4444,
      title: 'Member Left',
      description: `${member.user.tag} (<@${member.id}>)`,
      thumbnail: { url: member.user.displayAvatarURL({ size: 128 }) },
      timestamp: new Date().toISOString(),
    }],
  });
}

export async function logBanAdd(ban) {
  await safeSend(ban.guild, 'moderation', {
    embeds: [{
      color: 0xEF4444,
      title: 'Member Banned',
      description: `${ban.user.tag} (<@${ban.user.id}>)`,
      timestamp: new Date().toISOString(),
    }],
  });
}

// ────────────────────────────────────────────────────────────
// Voice logs
// ────────────────────────────────────────────────────────────

export async function logVoiceState(oldState, newState) {
  const guild = newState.guild ?? oldState.guild;
  if (!guild) return;
  const member = newState.member ?? oldState.member;
  if (!member) return;

  if (oldState.channelId === newState.channelId) return;

  let description;
  if (!oldState.channelId && newState.channelId) {
    description = `**${member.user.tag}** joined <#${newState.channelId}>`;
  } else if (oldState.channelId && !newState.channelId) {
    description = `**${member.user.tag}** left <#${oldState.channelId}>`;
  } else {
    description = `**${member.user.tag}** moved from <#${oldState.channelId}> to <#${newState.channelId}>`;
  }

  await safeSend(guild, 'voice', {
    embeds: [{
      color: 0x8B5CF6,
      title: 'Voice State',
      description,
      timestamp: new Date().toISOString(),
    }],
  });
}

// ────────────────────────────────────────────────────────────
// Channel logs
// ────────────────────────────────────────────────────────────

export async function logChannelCreate(channel) {
  if (!channel.guild) return;
  await safeSend(channel.guild, 'channel', {
    embeds: [{
      color: 0x22C55E,
      title: 'Channel Created',
      description: `<#${channel.id}> (\`${channel.name}\`, ${channel.type})`,
      timestamp: new Date().toISOString(),
    }],
  });
}

export async function logChannelDelete(channel) {
  if (!channel.guild) return;
  await safeSend(channel.guild, 'channel', {
    embeds: [{
      color: 0xEF4444,
      title: 'Channel Deleted',
      description: `\`${channel.name}\` (${channel.type})`,
      timestamp: new Date().toISOString(),
    }],
  });
}

export async function logChannelUpdate(oldChannel, newChannel) {
  const changes = [];
  if (oldChannel.name !== newChannel.name) changes.push(`Name: \`${oldChannel.name}\` → \`${newChannel.name}\``);
  if (oldChannel.topic !== newChannel.topic) changes.push(`Topic changed`);
  if (!changes.length) return;

  await safeSend(newChannel.guild, 'channel', {
    embeds: [{
      color: 0xF59E0B,
      title: 'Channel Updated',
      description: `<#${newChannel.id}>`,
      fields: [{ name: 'Changes', value: changes.join('\n') }],
      timestamp: new Date().toISOString(),
    }],
  });
}

// ────────────────────────────────────────────────────────────
// Role logs
// ────────────────────────────────────────────────────────────

export async function logRoleCreate(role) {
  if (!role.guild) return;
  await safeSend(role.guild, 'role', {
    embeds: [{
      color: 0x22C55E,
      title: 'Role Created',
      description: `<@&${role.id}> (\`${role.name}\`)`,
      timestamp: new Date().toISOString(),
    }],
  });
}

export async function logRoleDelete(role) {
  if (!role.guild) return;
  await safeSend(role.guild, 'role', {
    embeds: [{
      color: 0xEF4444,
      title: 'Role Deleted',
      description: `\`${role.name}\``,
      timestamp: new Date().toISOString(),
    }],
  });
}

export async function logRoleUpdate(oldRole, newRole) {
  const changes = [];
  if (oldRole.name !== newRole.name) changes.push(`Name: \`${oldRole.name}\` → \`${newRole.name}\``);
  if (oldRole.hexColor !== newRole.hexColor) changes.push(`Color: \`${oldRole.hexColor}\` → \`${newRole.hexColor}\``);
  if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) changes.push(`Permissions changed`);
  if (!changes.length) return;

  await safeSend(newRole.guild, 'role', {
    embeds: [{
      color: 0xF59E0B,
      title: 'Role Updated',
      description: `<@&${newRole.id}>`,
      fields: [{ name: 'Changes', value: changes.join('\n') }],
      timestamp: new Date().toISOString(),
    }],
  });
}

void AuditLogEvent;