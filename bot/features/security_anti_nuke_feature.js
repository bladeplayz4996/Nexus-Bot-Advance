/**
 * Nexus — security_anti_nuke_feature.js
 *
 * Monitors sensitive admin actions via guildAuditLogEntryCreate. Per-executor
 * sliding 60s heat windows catch destructive bursts. Trusted users (Permit)
 * and the guild owner are exempt.
 *
 * Threshold semantics:
 *   threshold = number of actions of this category within WINDOW_MS
 *   categoryWeight = the per-action weight used to compare against threshold
 *   trigger when cumulative heat >= threshold * categoryWeight
 */

import { AuditLogEvent, PermissionsBitField } from 'discord.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { isTrustedMember } from './permit_feature.js';
import { quarantineMember } from './lockdown_feature.js';
import { createCase, sendModLog } from './moderation_feature.js';
import { logger } from '../global_addons/error_logger.js';

const WINDOW_MS = 60_000;

const DEFAULT_WEIGHTS = {
  channelDelete: 100,
  roleDelete: 100,
  ban: 60,
  kick: 60,
  webhook: 80,
  botAdd: 200,
  memberRoleUpdate: 40,
  emojiDelete: 30,
  channelUpdate: 20,
  roleUpdate: 20,
};

const EVENT_TO_CATEGORY = {
  [AuditLogEvent.ChannelCreate]: 'channel',
  [AuditLogEvent.ChannelDelete]: 'channel',
  [AuditLogEvent.ChannelUpdate]: 'channel',
  [AuditLogEvent.ChannelOverwriteCreate]: 'channel',
  [AuditLogEvent.ChannelOverwriteDelete]: 'channel',
  [AuditLogEvent.ChannelOverwriteUpdate]: 'channel',

  [AuditLogEvent.RoleCreate]: 'role',
  [AuditLogEvent.RoleDelete]: 'role',
  [AuditLogEvent.RoleUpdate]: 'role',

  [AuditLogEvent.MemberBanAdd]: 'ban',
  [AuditLogEvent.MemberKick]: 'kick',
  [AuditLogEvent.MemberPrune]: 'kick',
  [AuditLogEvent.MemberRoleUpdate]: 'memberRoleUpdate',

  [AuditLogEvent.WebhookCreate]: 'webhook',
  [AuditLogEvent.WebhookDelete]: 'webhook',
  [AuditLogEvent.WebhookUpdate]: 'webhook',

  [AuditLogEvent.BotAdd]: 'botAdd',

  [AuditLogEvent.EmojiCreate]: 'emoji',
  [AuditLogEvent.EmojiDelete]: 'emoji',
  [AuditLogEvent.EmojiUpdate]: 'emoji',
};

const DEFAULT_THRESHOLDS = {
  channel: 5,
  role: 5,
  ban: 5,
  kick: 5,
  webhook: 3,
  botAdd: 1,
  memberRoleUpdate: 10,
  emoji: 10,
};

// guildId:userId:category -> [{ weight, at }]
const heatStore = new Map();

function pruneAndSum(key, now) {
  const arr = (heatStore.get(key) ?? []).filter((e) => now - e.at < WINDOW_MS);
  if (arr.length === 0) heatStore.delete(key);
  else heatStore.set(key, arr);
  return arr.reduce((s, e) => s + e.weight, 0);
}

function recordHeat(key, weight, now) {
  const arr = (heatStore.get(key) ?? []).filter((e) => now - e.at < WINDOW_MS);
  arr.push({ weight, at: now });
  heatStore.set(key, arr);
  return arr.reduce((s, e) => s + e.weight, 0);
}

function weightForCategory(category, event, cfg) {
  const weights = { ...DEFAULT_WEIGHTS, ...(cfg?.weights ?? {}) };
  if (category === 'channel' && event === AuditLogEvent.ChannelDelete) return weights.channelDelete;
  if (category === 'role' && event === AuditLogEvent.RoleDelete) return weights.roleDelete;
  if (category === 'ban') return weights.ban;
  if (category === 'kick') return weights.kick;
  if (category === 'webhook') return weights.webhook;
  if (category === 'botAdd') return weights.botAdd;
  if (category === 'memberRoleUpdate') return weights.memberRoleUpdate;
  if (category === 'emoji') return weights.emojiDelete;
  if (category === 'channel') return weights.channelUpdate ?? 20;
  if (category === 'role') return weights.roleUpdate ?? 20;
  return 20;
}

/**
 * The canonical weight per category used to compare against threshold.
 * threshold * categoryWeight() = the heat needed to trigger.
 * This keeps `threshold` meaning "N actions of this category".
 */
export function categoryWeight(category, cfg) {
  const weights = { ...DEFAULT_WEIGHTS, ...(cfg?.weights ?? {}) };
  switch (category) {
    case 'channel': return weights.channelDelete ?? 100;
    case 'role': return weights.roleDelete ?? 100;
    case 'ban': return weights.ban ?? 60;
    case 'kick': return weights.kick ?? 60;
    case 'webhook': return weights.webhook ?? 80;
    case 'botAdd': return weights.botAdd ?? 200;
    case 'memberRoleUpdate': return weights.memberRoleUpdate ?? 40;
    case 'emoji': return weights.emojiDelete ?? 30;
    default: return 100;
  }
}

async function applyAntiNukeAction(guild, executorId, cfg, category, cumulative, event) {
  const action = cfg?.action ?? 'quarantine';
  const reason = `Anti-nuke: exceeded ${category} threshold (heat ${cumulative}) for event ${event}`;

  const moderator = { id: guild.client.user.id, tag: guild.client.user.tag, username: guild.client.user.username };
  const targetUser = await guild.client.users.fetch(executorId).catch(() => null);
  if (!targetUser) return;
  const target = { id: targetUser.id, tag: targetUser.tag, username: targetUser.username };

  try {
    if (action === 'quarantine') {
      await quarantineMember({ guild, userId: executorId, reason, quarantinedBy: guild.client.user.id });
    } else if (action === 'derole') {
      const member = await guild.members.fetch(executorId).catch(() => null);
      if (member) {
        const removable = member.roles.cache.filter(
          (r) => r.id !== guild.id && !r.managed && guild.members.me?.roles?.highest?.comparePositionTo(r) > 0,
        );
        await member.roles.remove(removable, reason).catch(() => {});
      }
    } else if (action === 'kick') {
      const member = await guild.members.fetch(executorId).catch(() => null);
      if (member) await member.kick(reason).catch(() => {});
    } else if (action === 'ban') {
      await guild.members.ban(executorId, { reason }).catch(() => {});
    }

    const modCase = await createCase({
      guildId: guild.id,
      type: action === 'kick' ? 'kick' : action === 'ban' ? 'ban' : 'warn',
      target,
      moderator,
      reason,
    });
    if (modCase) await sendModLog(guild, modCase);

    const logChannelId = cfg?.logChannelId;
    if (logChannelId) {
      const ch = guild.channels.cache.get(logChannelId);
      if (ch?.isTextBased?.()) {
        await ch.send(
          `🚨 **Anti-nuke triggered** — action **${action}** on <@${executorId}> — ${reason}`,
        ).catch(() => {});
      }
    }
  } catch (error) {
    logger.error({ err: error, guildId: guild.id, executorId, action }, 'Anti-nuke action failed');
  }
}

export async function handleAuditLogEntry(entry, guild) {
  if (!guild) return;
  const category = EVENT_TO_CATEGORY[entry.action];
  if (!category) return;

  const executorId = entry.executorId;
  if (!executorId) return;

  if (executorId === guild.ownerId) return;
  if (executorId === guild.client.user.id) return;
  if (await isTrustedUser(guild.id, executorId)) return;
  const executorMember = await guild.members.fetch(executorId).catch(() => null);
  if (executorMember && await isTrustedMember(guild.id, executorMember)) return;

  const doc = await getGuildConfig(guild.id).catch(() => null);
  const cfg = doc?.features?.anti_nuke;
  if (!cfg?.enabled) return;

  if (cfg.config?.monitorAdmins !== true && executorMember?.permissions?.has(PermissionsBitField.Flags.Administrator)) return;

  const thresholds = { ...DEFAULT_THRESHOLDS, ...(cfg.config?.thresholds ?? {}) };
  const threshold = thresholds[category] ?? 5;
  const weight = weightForCategory(category, entry.action, cfg.config);
  const unitWeight = categoryWeight(category, cfg.config);

  const now = Date.now();
  const key = `${guild.id}:${executorId}:${category}`;
  pruneAndSum(key, now);
  const cumulative = recordHeat(key, weight, now);

  // threshold means "N actions of this category"; unitWeight is the canonical
  // weight per action so the comparison stays stable regardless of which
  // individual event type contributed to the heat.
  if (cumulative >= threshold * unitWeight) {
    heatStore.delete(key);
    await applyAntiNukeAction(guild, executorId, cfg.config, category, cumulative, entry.action);
  }
}

export function resetHeat(guildId, userId = null) {
  const prefix = userId ? `${guildId}:${userId}:` : `${guildId}:`;
  for (const key of [...heatStore.keys()]) {
    if (key.startsWith(prefix)) heatStore.delete(key);
  }
}