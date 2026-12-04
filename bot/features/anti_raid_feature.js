/**
 * Nexus — anti_raid_feature.js
 *
 * Join-gate rules + raid detection. Runs on every guildMemberAdd.
 * If a rule matches, the member is kick/quarantine/ban'd per config.
 * If join rate exceeds the raid window, auto-panic is triggered.
 *
 * Config (features.raid_protection.config):
 *   minAccountAgeDays, blockDefaultAvatar, blockInviteUsernames,
 *   usernamePatterns: string[],
 *   raidWindowSeconds (default 30), raidJoinThreshold (default 10),
 *   action: 'kick' | 'quarantine' | 'ban',
 *   raidAction: 'panic' | 'lockdown' | 'quarantine',
 *   verifyNewMembers: bool (redirects to verification flow instead of direct action)
 */

import { getGuildConfig } from '../global_addons/config_manager.js';
import { isTrustedMember } from './permit_feature.js';
import { quarantineMember, activatePanic, lockChannels } from './lockdown_feature.js';
import { startVerificationFor } from './verification_feature.js';
import { logger } from '../global_addons/error_logger.js';

const joinWindow = new Map(); // guildId -> [{ at, userId }]

const INVITE_LIKE_RE = /(discord\.gg|discordapp\.com\/invite|discord\.com\/invite)\//i;

function matchesRule(member, cfg) {
  const reasons = [];

  if (cfg.minAccountAgeDays > 0) {
    const ageDays = (Date.now() - member.user.createdTimestamp) / 86400_000;
    if (ageDays < cfg.minAccountAgeDays) reasons.push(`account age ${ageDays.toFixed(1)}d < ${cfg.minAccountAgeDays}d`);
  }

  if (cfg.blockDefaultAvatar) {
    const defaultAvatar = member.user.displayAvatarURL({ size: 32, extension: 'png' });
    // Default avatars use CDN path /embed/avatars/
    if (defaultAvatar.includes('/embed/avatars/')) reasons.push('default avatar');
  }

  if (cfg.blockInviteUsernames && INVITE_LIKE_RE.test(member.user.username)) {
    reasons.push('username contains invite');
  }

  if (Array.isArray(cfg.usernamePatterns)) {
    for (const pat of cfg.usernamePatterns) {
      try {
        if (new RegExp(pat, 'i').test(member.user.username)) {
          reasons.push(`username matches pattern: ${pat}`);
          break;
        }
      } catch { /* invalid regex ignored */ }
    }
  }

  return reasons;
}

async function applyAction(member, action, reason) {
  const guild = member.guild;
  try {
    if (action === 'kick') {
      await member.kick(reason);
    } else if (action === 'ban') {
      await guild.members.ban(member.id, { reason });
    } else if (action === 'quarantine') {
      await quarantineMember({ guild, userId: member.id, reason, quarantinedBy: guild.client.user.id });
    }
  } catch (error) {
    logger.warn({ err: error, guildId: guild.id, userId: member.id, action }, 'Raid-protection action failed');
  }
}

export async function handleMemberJoin(member) {
  const guild = member.guild;
  const doc = await getGuildConfig(guild.id).catch(() => null);
  if (!doc) return;

  // Trusted bypass
  if (await isTrustedMember(guild.id, member)) return;

  const cfg = doc.features?.raid_protection?.config;
  if (!cfg || doc.features.raid_protection.enabled === false) return;

  // ── Join-rate tracking ────────────────────────────────
  const now = Date.now();
  const windowMs = (cfg.raidWindowSeconds ?? 30) * 1000;
  const threshold = cfg.raidJoinThreshold ?? 10;
  const arr = (joinWindow.get(guild.id) ?? []).filter((e) => now - e.at < windowMs);
  arr.push({ at: now, userId: member.id });
  joinWindow.set(guild.id, arr);

  if (arr.length >= threshold) {
    joinWindow.delete(guild.id);
    logger.warn({ guildId: guild.id, count: arr.length }, 'Raid detected — applying raid action');
    await handleRaidBurst(guild, cfg, arr.map((e) => e.userId));
    return;
  }

  // ── Per-member rule checks ────────────────────────────
  const reasons = matchesRule(member, cfg);
  if (reasons.length === 0) {
    // Optionally require verification
    if (cfg.verifyNewMembers) {
      await startVerificationFor(guild, member).catch((err) =>
        logger.warn({ err, guildId: guild.id }, 'Verification start failed'),
      );
    }
    return;
  }

  const reason = `Join gate: ${reasons.join(', ')}`;

  if (cfg.verifyNewMembers) {
    await startVerificationFor(guild, member, { reason }).catch(() => {});
    return;
  }

  await applyAction(member, cfg.action ?? 'kick', reason);
}

async function handleRaidBurst(guild, cfg, userIds) {
  const raidAction = cfg.raidAction ?? 'panic';

  if (raidAction === 'panic') {
    await activatePanic(guild, guild.client.user.id, 'Auto: join-rate burst detected');
  } else if (raidAction === 'lockdown') {
    const textChannels = [...guild.channels.cache.values()].filter((c) => c.isTextBased?.() && !c.isThread?.());
    await lockChannels(guild, textChannels.map((c) => c.id), guild.client.user.id, 'Auto: raid lockdown');
  } else if (raidAction === 'quarantine') {
    for (const uid of userIds) {
      await quarantineMember({ guild, userId: uid, reason: 'Raid burst', quarantinedBy: guild.client.user.id }).catch(() => {});
    }
  }

  // Escalate individual joins per rule
  for (const uid of userIds) {
    const member = await guild.members.fetch(uid).catch(() => null);
    if (!member) continue;
    if (await isTrustedMember(guild.id, member)) continue;
    const reasons = matchesRule(member, cfg);
    if (reasons.length > 0) {
      await applyAction(member, cfg.action ?? 'kick', `Raid burst: ${reasons.join(', ')}`);
    }
  }
}