/**
 * Nexus — moderation_feature.js
 *
 * Core moderation logic: bans, kicks, timeouts, warnings, case tracking,
 * purge, slowmode, lock/unlock. Every command dispatches here; every case
 * generates an entry and (if configured) posts to the moderation log channel.
 *
 * Config:
 *   features.logs.config.channels.moderation  → where case summaries go
 *   features.moderation.config                → { requireReason, dmUser, logChannelId }
 */

import { PermissionsBitField } from 'discord.js';
import { ModerationCase } from '../../data/schemas/models/ModerationCase.js';
import { getGuildConfig, incrementCounter } from '../global_addons/config_manager.js';
import { canActOnMember, isGuildOwner } from '../global_addons/permission_guard.js';
import { logError, logger } from '../global_addons/error_logger.js';

// ────────────────────────────────────────────────────────────
// Case creation + logging
// ────────────────────────────────────────────────────────────

async function createCase({ guildId, type, target, moderator, reason, duration = null }) {
  const caseId = await incrementCounter(guildId, 'caseId');
  const expiresAt = duration ? new Date(Date.now() + duration) : null;

  const doc = await ModerationCase.create({
    guildId,
    caseId,
    type,
    targetId: target.id,
    targetTag: target.tag ?? target.username ?? '',
    moderatorId: moderator.id,
    moderatorTag: moderator.tag ?? moderator.username ?? '',
    reason: reason ?? null,
    duration,
    expiresAt,
    active: true,
  });
  return doc;
}

async function sendModLog(guild, modCase) {
  const doc = await getGuildConfig(guild.id).catch(() => null);
  const channelId =
    doc?.features?.moderation?.config?.logChannelId ??
    doc?.features?.logs?.config?.channels?.moderation;
  if (!channelId) return;

  const channel = guild.channels.cache.get(channelId);
  if (!channel?.isTextBased?.()) return;

  const embed = {
    color: 0x8B5CF6,
    title: `Case #${modCase.caseId} — ${modCase.type.toUpperCase()}`,
    fields: [
      { name: 'Target', value: `<@${modCase.targetId}> (${modCase.targetId})`, inline: true },
      { name: 'Moderator', value: `<@${modCase.moderatorId}> (${modCase.moderatorId})`, inline: true },
      { name: 'Reason', value: modCase.reason || '*(none provided)*' },
    ],
    timestamp: new Date().toISOString(),
  };
  if (modCase.duration) {
    embed.fields.push({ name: 'Duration', value: `${Math.round(modCase.duration / 1000)}s`, inline: true });
  }
  await channel.send({ embeds: [embed] }).catch(() => {});
}

async function tryDmUser(guild, userId, text) {
  const doc = await getGuildConfig(guild.id).catch(() => null);
  if (doc?.features?.moderation?.config?.dmUser === false) return;
  const user = await guild.client.users.fetch(userId).catch(() => null);
  if (!user) return;
  await user.send(text).catch(() => {});
}

// ────────────────────────────────────────────────────────────
// Ban / unban / softban / kick
// ────────────────────────────────────────────────────────────

export async function banMember({ guild, user, moderator, reason, deleteMessageDays = 0, silent = false }) {
  if (user.id === guild.ownerId) throw new Error('Cannot ban the guild owner.');
  const member = await guild.members.fetch(user.id).catch(() => null);
  if (member && !canActOnMember(guild, guild.members.me, member)) {
    throw new Error('Nexus cannot ban this member (hierarchy).');
  }
  if (member && moderator.id !== guild.ownerId && !canActOnMember(guild, moderator, member)) {
    throw new Error('You cannot ban this member (hierarchy).');
  }

  await guild.members.ban(user.id, { reason: reason ?? `Banned by ${moderator.tag}`, deleteMessageSeconds: deleteMessageDays * 86400 });
  const modCase = await createCase({ guildId: guild.id, type: 'ban', target: user, moderator, reason, duration: null });
  await sendModLog(guild, modCase);
  await tryDmUser(guild, user.id, `You were banned from **${guild.name}**${reason ? `: ${reason}` : ''}.`);
  return modCase;
}

export async function unbanUser({ guild, userId, moderator, reason }) {
  await guild.members.unban(userId, reason ?? `Unbanned by ${moderator.tag}`);
  const modCase = await createCase({
    guildId: guild.id,
    type: 'unban',
    target: { id: userId, tag: userId, username: userId },
    moderator,
    reason,
  });
  await sendModLog(guild, modCase);
  return modCase;
}

export async function softbanMember({ guild, user, moderator, reason, deleteMessageDays = 1 }) {
  if (user.id === guild.ownerId) throw new Error('Cannot softban the guild owner.');
  await guild.members.ban(user.id, {
    reason: reason ?? `Softbanned by ${moderator.tag}`,
    deleteMessageSeconds: deleteMessageDays * 86400,
  });
  await guild.members.unban(user.id, 'Softban unban').catch(() => {});
  const modCase = await createCase({
    guildId: guild.id,
    type: 'softban',
    target: user,
    moderator,
    reason,
  });
  await sendModLog(guild, modCase);
  return modCase;
}

export async function kickMember({ guild, user, moderator, reason }) {
  if (user.id === guild.ownerId) throw new Error('Cannot kick the guild owner.');
  const member = await guild.members.fetch(user.id).catch(() => null);
  if (!member) throw new Error('Member not in the server.');
  if (!canActOnMember(guild, guild.members.me, member)) {
    throw new Error('Nexus cannot kick this member (hierarchy).');
  }
  if (moderator.id !== guild.ownerId && !canActOnMember(guild, moderator, member)) {
    throw new Error('You cannot kick this member (hierarchy).');
  }

  await member.kick(reason ?? `Kicked by ${moderator.tag}`);
  const modCase = await createCase({ guildId: guild.id, type: 'kick', target: user, moderator, reason });
  await sendModLog(guild, modCase);
  await tryDmUser(guild, user.id, `You were kicked from **${guild.name}**${reason ? `: ${reason}` : ''}.`);
  return modCase;
}

// ────────────────────────────────────────────────────────────
// Timeout / unmute
// ────────────────────────────────────────────────────────────

const MAX_TIMEOUT_MS = 28 * 24 * 3600_000;

export async function timeoutMember({ guild, user, moderator, reason, durationMs }) {
  if (!durationMs || durationMs <= 0 || durationMs > MAX_TIMEOUT_MS) {
    throw new Error('Duration must be between 1ms and 28 days.');
  }
  const member = await guild.members.fetch(user.id).catch(() => null);
  if (!member) throw new Error('Member not in the server.');
  if (!canActOnMember(guild, guild.members.me, member)) {
    throw new Error('Nexus cannot timeout this member (hierarchy).');
  }
  if (moderator.id !== guild.ownerId && !canActOnMember(guild, moderator, member)) {
    throw new Error('You cannot timeout this member (hierarchy).');
  }

  await member.timeout(durationMs, reason ?? `Timeout by ${moderator.tag}`);
  const modCase = await createCase({
    guildId: guild.id, type: 'timeout', target: user, moderator, reason, duration: durationMs,
  });
  await sendModLog(guild, modCase);
  await tryDmUser(guild, user.id, `You were timed out in **${guild.name}** for ${Math.round(durationMs / 1000)}s${reason ? `: ${reason}` : ''}.`);
  return modCase;
}

export async function unmuteMember({ guild, user, moderator, reason }) {
  const member = await guild.members.fetch(user.id).catch(() => null);
  if (!member) throw new Error('Member not in the server.');
  await member.timeout(null, reason ?? `Unmuted by ${moderator.tag}`);
  const modCase = await createCase({ guildId: guild.id, type: 'unmute', target: user, moderator, reason });
  await sendModLog(guild, modCase);
  return modCase;
}

// ────────────────────────────────────────────────────────────
// Warnings
// ────────────────────────────────────────────────────────────

export async function warnMember({ guild, user, moderator, reason }) {
  const modCase = await createCase({ guildId: guild.id, type: 'warn', target: user, moderator, reason });
  await sendModLog(guild, modCase);
  await tryDmUser(guild, user.id, `You were warned in **${guild.name}**${reason ? `: ${reason}` : ''}.`);

  const warns = await ModerationCase.countDocuments({ guildId: guild.id, targetId: user.id, type: 'warn' });
  const doc = await getGuildConfig(guild.id).catch(() => null);
  const escalation = doc?.features?.warnings?.config?.escalation ?? [];
  for (const step of escalation) {
    if (warns >= step.warns && step.action) {
      try {
        if (step.action === 'timeout' && step.durationMs) {
          const member = await guild.members.fetch(user.id).catch(() => null);
          if (member) await member.timeout(step.durationMs, `Auto: ${step.warns} warns`).catch(() => {});
        } else if (step.action === 'kick') {
          const member = await guild.members.fetch(user.id).catch(() => null);
          if (member) await member.kick(`Auto: ${step.warns} warns`).catch(() => {});
        } else if (step.action === 'ban') {
          await guild.members.ban(user.id, { reason: `Auto: ${step.warns} warns` }).catch(() => {});
        }
      } catch (error) {
        logger.warn({ err: error, guildId: guild.id, userId: user.id }, 'Warning escalation failed');
      }
      break;
    }
  }
  return modCase;
}

export async function getWarnings(guildId, userId) {
  return ModerationCase.find({ guildId, targetId: userId, type: 'warn' }).sort({ createdAt: -1 }).lean();
}

export async function clearWarnings(guildId, userId) {
  const result = await ModerationCase.deleteMany({ guildId, targetId: userId, type: 'warn' });
  return result.deletedCount ?? 0;
}

// ────────────────────────────────────────────────────────────
// Case queries
// ────────────────────────────────────────────────────────────

export async function getCase(guildId, caseId) {
  return ModerationCase.findOne({ guildId, caseId }).lean();
}

export async function listCases(guildId, { userId, type, limit = 20 } = {}) {
  const query = { guildId };
  if (userId) query.targetId = userId;
  if (type) query.type = type;
  return ModerationCase.find(query).sort({ caseId: -1 }).limit(limit).lean();
}

// ────────────────────────────────────────────────────────────
// Channel utilities
// ────────────────────────────────────────────────────────────

export async function purgeMessages(channel, count, { filterUserId = null, filterBots = false } = {}) {
  if (!channel?.isTextBased?.()) throw new Error('Channel is not text-based.');
  if (count < 1 || count > 100) throw new Error('Count must be 1–100.');

  const messages = await channel.messages.fetch({ limit: count });
  let filtered = [...messages.values()];
  if (filterUserId) filtered = filtered.filter((m) => m.author.id === filterUserId);
  if (filterBots) filtered = filtered.filter((m) => m.author.bot);

  const fourteenDaysAgo = Date.now() - 14 * 86400_000;
  const deletable = filtered.filter((m) => m.createdTimestamp > fourteenDaysAgo);
  const skipped = filtered.length - deletable.length;

  if (deletable.length === 0) return { deleted: 0, skipped };

  await channel.bulkDelete(deletable, true);
  return { deleted: deletable.length, skipped };
}

export async function setSlowmode(channel, seconds, moderator) {
  if (seconds < 0 || seconds > 21600) throw new Error('Slowmode must be 0–21600 seconds.');
  await channel.setRateLimitPerUser(seconds, `By ${moderator.tag}`);
  return seconds;
}

export async function lockChannel(channel, moderator, reason) {
  const everyone = channel.guild.roles.everyone;
  await channel.permissionOverwrites.edit(
    everyone,
    { SendMessages: false },
    { reason: reason ?? `Locked by ${moderator.tag}` },
  );
}

export async function unlockChannel(channel, moderator, reason) {
  const everyone = channel.guild.roles.everyone;
  await channel.permissionOverwrites.edit(
    everyone,
    { SendMessages: null },
    { reason: reason ?? `Unlocked by ${moderator.tag}` },
  );
}

export async function requirePermission(interaction, permission) {
  if (!interaction.member) return false;
  if (interaction.member.id === interaction.guild.ownerId) return true;
  return interaction.member.permissions.has(permission);
}

export async function requireBotPermission(interaction, permission) {
  const me = interaction.guild?.members?.me;
  return !!me?.permissions?.has(permission);
}

export { createCase, sendModLog };

void PermissionsBitField;
void isGuildOwner;
void logError;