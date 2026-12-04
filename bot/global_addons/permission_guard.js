/**
 * Nexus — permission_guard.js
 *
 * Every permission, hierarchy, command, and dashboard-access check in Nexus
 * is routed through this module. Frontend checks are UX only — backend and
 * bot MUST call these functions before any protected action.
 */

import { PermissionsBitField } from 'discord.js';

// ────────────────────────────────────────────────────────────
// Basic identity checks
// ────────────────────────────────────────────────────────────

export function isGuildOwner(guild, userId) {
  return !!guild && !!userId && guild.ownerId === userId;
}

export function isAdministrator(member) {
  return !!member?.permissions?.has(PermissionsBitField.Flags.Administrator);
}

export function hasPermission(member, permission) {
  return !!member?.permissions?.has(permission);
}

export function hasAllPermissions(member, permissions = []) {
  if (!member || permissions.length === 0) return false;
  return member.permissions.has(permissions, false);
}

export function hasAnyPermission(member, permissions = []) {
  if (!member || permissions.length === 0) return false;
  return member.permissions.has(permissions, true);
}

export function hasAnyRole(member, roleIds = []) {
  if (!member || !roleIds?.length) return false;
  return roleIds.some((id) => member.roles?.cache?.has(id));
}

export function hasAllRoles(member, roleIds = []) {
  if (!member || !roleIds?.length) return false;
  return roleIds.every((id) => member.roles?.cache?.has(id));
}

// ────────────────────────────────────────────────────────────
// Hierarchy
// ────────────────────────────────────────────────────────────

/**
 * True when `actor` has a strictly higher top role than `target`.
 * Guild owner always outranks everyone; nobody outranks the owner.
 */
export function isHigherThan(guild, actor, target) {
  if (!guild || !actor || !target) return false;
  if (guild.ownerId === actor.id) return true;
  if (guild.ownerId === target.id) return false;
  return actor.roles.highest.comparePositionTo(target.roles.highest) > 0;
}

/**
 * True when Nexus (the bot's own member) can manage the target role.
 * Discord requires the bot's highest role to be strictly above the target.
 */
export function canManageRole(guild, botMember, targetRole) {
  if (!guild || !botMember || !targetRole) return false;
  if (targetRole.managed) return false; // integration-managed roles cannot be assigned
  if (targetRole.id === guild.id) return false; // @everyone
  return botMember.roles.highest.comparePositionTo(targetRole) > 0;
}

/**
 * True when `actor` can perform a moderation action on `target`.
 * Denies acting on self, on the guild owner, on a higher/equal member,
 * and (if `actor` is not the owner) acting on another admin.
 */
export function canActOnMember(guild, actor, target) {
  if (!guild || !actor || !target) return false;
  if (actor.id === target.id) return false;
  if (target.id === guild.ownerId) return false;
  if (actor.id === guild.ownerId) return true;
  if (isAdministrator(target) && !isAdministrator(actor)) return false;
  return actor.roles.highest.comparePositionTo(target.roles.highest) > 0;
}

// ────────────────────────────────────────────────────────────
// Command-level checks
// ────────────────────────────────────────────────────────────

/**
 * @returns {{ ok: boolean, reason?: string }}
 */
export function canUseCommand({
  member,
  guild,
  commandName,
  commandSettings = {},
  requiredPermissions = [],
  channelId = null,
}) {
  if (!member || !guild) return { ok: false, reason: 'Missing context' };

  // Owners and admins bypass per-command role/permission gates.
  const ownerOrAdmin = isGuildOwner(guild, member.id) || isAdministrator(member);

  const cfg = commandSettings?.[commandName] ?? {};

  if (cfg.enabled === false && !ownerOrAdmin) {
    return { ok: false, reason: 'Command is disabled on this server.' };
  }

  if (!ownerOrAdmin) {
    if (cfg.allowedRoles?.length && !hasAnyRole(member, cfg.allowedRoles)) {
      return { ok: false, reason: 'You do not have a role allowed to use this command.' };
    }
    if (cfg.deniedRoles?.length && hasAnyRole(member, cfg.deniedRoles)) {
      return { ok: false, reason: 'A role on your account is denied use of this command.' };
    }
    if (requiredPermissions.length && !hasAllPermissions(member, requiredPermissions)) {
      return { ok: false, reason: 'You are missing required permissions.' };
    }
  }

  if (channelId) {
    const allowed = cfg.allowedChannels ?? [];
    const denied = cfg.deniedChannels ?? [];
    if (denied.includes(channelId) && !ownerOrAdmin) {
      return { ok: false, reason: 'This command is not allowed in this channel.' };
    }
    if (allowed.length && !allowed.includes(channelId) && !ownerOrAdmin) {
      return { ok: false, reason: 'This command is only allowed in specific channels.' };
    }
  }

  return { ok: true };
}

// ────────────────────────────────────────────────────────────
// Dashboard access
// ────────────────────────────────────────────────────────────

/**
 * Determines whether a user may manage the given guild in the dashboard.
 * Uses the guild doc's `dashboard` settings.
 *
 * @returns {boolean}
 */
export function canAccessGuildDashboard({ userId, guild, guildDoc }) {
  if (!userId || !guild) return false;

  // Owner always has access.
  if (guild.ownerId === userId) return true;

  const accessMode = guildDoc?.dashboard?.accessMode ?? 'admins';
  if (accessMode === 'owner') return false;

  const member = guild.members?.cache?.get(userId) ?? null;
  if (!member) return false;

  if (accessMode === 'admins') return isAdministrator(member);

  if (accessMode === 'roles') {
    const allowedRoles = [
      ...(guildDoc?.dashboard?.staffRoles ?? []),
      ...(guildDoc?.dashboard?.adminRoles ?? []),
    ];
    return hasAnyRole(member, allowedRoles);
  }

  return false;
}

// ────────────────────────────────────────────────────────────
// Convenience: throw-on-failure helper
// ────────────────────────────────────────────────────────────

export class PermissionDeniedError extends Error {
  constructor(reason = 'Permission denied') {
    super(reason);
    this.name = 'PermissionDeniedError';
    this.reason = reason;
  }
}

export function assertCanUseCommand(options) {
  const result = canUseCommand(options);
  if (!result.ok) throw new PermissionDeniedError(result.reason);
  return true;
}