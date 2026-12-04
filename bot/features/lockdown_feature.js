/**
 * Nexus — lockdown_feature.js
 *
 * Channel lockdown, join lockdown (via quarantine), invite pause, role
 * lockdown, panic mode. State persisted in Guild.features.lockdown.config.state
 * so restart doesn't silently unlock.
 *
 * Also hosts quarantineMember used by anti-nuke.
 */

import { PermissionFlagsBits } from 'discord.js';
import { Quarantine } from '../../data/schemas/models/Quarantine.js';
import { getGuildConfig, updateGuildConfig } from '../global_addons/config_manager.js';
import { canManageRole } from '../global_addons/permission_guard.js';
import { logger } from '../global_addons/error_logger.js';

// ────────────────────────────────────────────────────────────
// Quarantine
// ────────────────────────────────────────────────────────────

async function ensureQuarantineRole(guild) {
  let role = guild.roles.cache.find((r) => r.name === 'Nexus Quarantined' && !r.managed);
  if (role) return role;

  role = await guild.roles.create({
    name: 'Nexus Quarantined',
    colors: { primaryColor: 0x808080 },
    permissions: [],
    reason: 'Nexus quarantine role',
  }).catch(() => null);

  // Deny all channels
  if (role) {
    for (const channel of guild.channels.cache.values()) {
      if (channel.isTextBased?.() || channel.isVoiceBased?.()) {
        await channel.permissionOverwrites.edit(role, {
          ViewChannel: false,
          SendMessages: false,
          Connect: false,
          Speak: false,
          AddReactions: false,
        }).catch(() => {});
      }
    }
  }
  return role;
}

export async function quarantineMember({ guild, userId, reason, quarantinedBy }) {
  const bot = guild.members.me;
  if (!bot?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    throw new Error('Nexus lacks Manage Roles.');
  }

  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) throw new Error('Member not in the server.');

  if (member.id === guild.ownerId) throw new Error('Cannot quarantine the guild owner.');
  if (bot.roles.highest.comparePositionTo(member.roles.highest) <= 0) {
    throw new Error('Nexus cannot quarantine a member with an equal or higher role.');
  }

  const existing = await Quarantine.findOne({ guildId: guild.id, userId });
  if (existing) return false; // already quarantined

  const snapshot = member.roles.cache
    .filter((r) => r.id !== guild.id && !r.managed && canManageRole(guild, bot, r))
    .map((r) => r.id);

  const quarantineRole = await ensureQuarantineRole(guild);
  if (!quarantineRole) throw new Error('Could not create quarantine role.');

  await member.roles.set([quarantineRole.id], reason ?? 'Quarantined');

  await Quarantine.create({
    guildId: guild.id,
    userId,
    roles: snapshot,
    reason: reason ?? null,
    quarantinedBy: quarantinedBy ?? null,
  });

  return true;
}

export async function releaseQuarantine(guild, userId, releasedBy) {
  const entry = await Quarantine.findOneAndDelete({ guildId: guild.id, userId });
  if (!entry) return false;

  const member = await guild.members.fetch(userId).catch(() => null);
  if (member) {
    const bot = guild.members.me;
    const restore = entry.roles.filter((id) => {
      const role = guild.roles.cache.get(id);
      return role && canManageRole(guild, bot, role);
    });
    const quarantineRole = guild.roles.cache.find((r) => r.name === 'Nexus Quarantined');
    const toAdd = [...restore, ...(quarantineRole && member.roles.cache.has(quarantineRole.id) ? [] : [])];
    await member.roles.set(toAdd, `Quarantine released by ${releasedBy ?? 'system'}`).catch(() => {});
  }
  return true;
}

export async function listQuarantined(guildId) {
  return Quarantine.find({ guildId }).lean();
}

// ────────────────────────────────────────────────────────────
// Lockdown state
// ────────────────────────────────────────────────────────────

const defaultState = () => ({
  active: false,
  channels: [],       // channelIds with SendMessages denied to @everyone
  roleIds: [],        // roleIds with SendMessages denied
  invitesPaused: [],  // invite codes paused during lockdown
  raidMode: false,
  panic: false,
  activatedAt: null,
  activatedBy: null,
  reason: null,
});

export async function getLockdownState(guildId) {
  const doc = await getGuildConfig(guildId).catch(() => null);
  return doc?.features?.lockdown?.config?.state ?? defaultState();
}

async function setLockdownState(guildId, patch) {
  const current = await getLockdownState(guildId);
  const next = { ...defaultState(), ...current, ...patch };
  await updateGuildConfig(guildId, {
    'features.lockdown.enabled': true,
    'features.lockdown.config.state': next,
  });
  return next;
}

// ────────────────────────────────────────────────────────────
// Channel / role / invite / join lockdowns
// ────────────────────────────────────────────────────────────

export async function lockChannels(guild, channelIds, activatedBy, reason) {
  const state = await getLockdownState(guild.id);
  const locked = new Set(state.channels);

  for (const id of channelIds) {
    const channel = guild.channels.cache.get(id);
    if (!channel) continue;
    await channel.permissionOverwrites.edit(
      guild.roles.everyone,
      { SendMessages: false },
      { reason: reason ?? `Lockdown by ${activatedBy}` },
    ).catch(() => {});
    locked.add(id);
  }

  return setLockdownState(guild.id, {
    active: true,
    channels: [...locked],
    activatedAt: state.activatedAt ?? new Date(),
    activatedBy: state.activatedBy ?? activatedBy,
    reason: reason ?? state.reason,
  });
}

export async function unlockChannels(guild, channelIds) {
  const state = await getLockdownState(guild.id);
  const remaining = new Set(state.channels);
  for (const id of channelIds) {
    const channel = guild.channels.cache.get(id);
    if (channel) {
      await channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: null }, { reason: 'Unlock' }).catch(() => {});
    }
    remaining.delete(id);
  }
  return setLockdownState(guild.id, {
    channels: [...remaining],
    active: remaining.size > 0,
  });
}

export async function lockRoles(guild, roleIds, activatedBy) {
  const state = await getLockdownState(guild.id);
  const locked = new Set(state.roleIds);
  for (const id of roleIds) {
    const role = guild.roles.cache.get(id);
    if (!role) continue;
    for (const channel of guild.channels.cache.values()) {
      if (!channel.isTextBased?.()) continue;
      await channel.permissionOverwrites.edit(role, { SendMessages: false }, { reason: `Role lockdown by ${activatedBy}` }).catch(() => {});
    }
    locked.add(id);
  }
  return setLockdownState(guild.id, { roleIds: [...locked], active: true });
}

export async function unlockRoles(guild, roleIds) {
  const state = await getLockdownState(guild.id);
  const remaining = new Set(state.roleIds);
  for (const id of roleIds) {
    const role = guild.roles.cache.get(id);
    if (role) {
      for (const channel of guild.channels.cache.values()) {
        if (!channel.isTextBased?.()) continue;
        await channel.permissionOverwrites.edit(role, { SendMessages: null }, { reason: 'Role unlock' }).catch(() => {});
      }
    }
    remaining.delete(id);
  }
  return setLockdownState(guild.id, { roleIds: [...remaining], active: remaining.size > 0 });
}

export async function pauseAllInvites(guild, activatedBy) {
  const invites = await guild.invites.fetch().catch(() => null);
  if (!invites) return [];
  const state = await getLockdownState(guild.id);
  const paused = new Set(state.invitesPaused);
  // Cannot pause invites directly — record and revoke
  for (const invite of invites.values()) {
    paused.add(invite.code);
    await invite.delete(`Invite lockdown by ${activatedBy}`).catch(() => {});
  }
  return setLockdownState(guild.id, { invitesPaused: [...paused] });
}

// ────────────────────────────────────────────────────────────
// Panic mode
// ────────────────────────────────────────────────────────────

export async function activatePanic(guild, activatedBy, reason = 'Manual panic mode') {
  const textChannels = [...guild.channels.cache.values()].filter((c) => c.isTextBased?.() && !c.isThread?.());
  await lockChannels(guild, textChannels.map((c) => c.id), activatedBy, reason);
  await pauseAllInvites(guild, activatedBy);
  return setLockdownState(guild.id, {
    raidMode: true,
    panic: true,
    activatedBy,
    activatedAt: new Date(),
    reason,
  });
}

export async function deactivatePanic(guild, deactivatedBy) {
  const state = await getLockdownState(guild.id);
  await unlockChannels(guild, state.channels);
  return setLockdownState(guild.id, {
    active: false,
    channels: [],
    roleIds: [],
    raidMode: false,
    panic: false,
    invitesPaused: [],
    activatedBy: deactivatedBy,
    activatedAt: null,
    reason: null,
  });
}

// ────────────────────────────────────────────────────────────
// Ping-raid detector (called from messageCreate)
// ────────────────────────────────────────────────────────────

const pingWindows = new Map(); // guildId -> [{ at }]

export async function checkPingRaid(message) {
  if (!message.guild || message.author.bot) return;
  const doc = await getGuildConfig(message.guild.id).catch(() => null);
  const cfg = doc?.features?.raid_protection?.config;
  if (!cfg?.pingRaidEnabled) return;

  const windowMs = 10_000;
  const threshold = cfg.pingRaidThreshold ?? 5;
  const now = Date.now();
  const arr = (pingWindows.get(message.guild.id) ?? []).filter((e) => now - e.at < windowMs);
  arr.push({ at: now });
  pingWindows.set(message.guild.id, arr);

  const mentions = message.mentions?.users?.size + message.mentions?.roles?.size;
  if (mentions >= 3 && arr.length >= threshold) {
    await activatePanic(message.guild, message.client.user.id, 'Auto: ping-raid detected');
    pingWindows.delete(message.guild.id);
    logger.warn({ guildId: message.guild.id }, 'Auto panic triggered by ping-raid detector');
  }
}

void logger;