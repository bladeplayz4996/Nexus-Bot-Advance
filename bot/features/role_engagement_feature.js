/**
 * Nexus — role_engagement_feature.js
 *
 * Auto roles, persistent roles, tag role, and factions.
 *
 * Feature config shapes (stored under Guild.features.<key>.config):
 *   auto_roles:        { roles: [{ roleId, delayMs }] }
 *   persistent_roles:  { roles: [roleId, …] }
 *   tag_role:          { roleId, tag }
 *   factions:          { factions: [{ name, roleId }] }
 */

import { getGuildConfig } from '../global_addons/config_manager.js';
import { canManageRole } from '../global_addons/permission_guard.js';
import { logger } from '../global_addons/error_logger.js';

// ────────────────────────────────────────────────────────────
// Auto roles
// ────────────────────────────────────────────────────────────

export async function applyAutoRoles(member) {
  const doc = await getGuildConfig(member.guild.id).catch(() => null);
  if (!doc) return;
  const feature = doc.features?.auto_roles;
  if (feature?.enabled === false) return;
  const roles = feature?.config?.roles ?? [];
  if (roles.length === 0) return;

  const bot = member.guild.members.me;
  for (const entry of roles) {
    const role = member.guild.roles.cache.get(entry.roleId);
    if (!role || !bot || !canManageRole(member.guild, bot, role)) continue;

    try {
      if (entry.delayMs && entry.delayMs > 0) {
        // Schedule the assignment — do NOT add then remove.
        setTimeout(() => {
          // Re-fetch to catch cases where the member left before the timer fired.
          member.guild.members.fetch(member.id)
            .then((fresh) => fresh.roles.add(role.id, `Auto-role (delayed ${entry.delayMs}ms)`))
            .catch((err) => logger.debug({ err, guildId: member.guild.id, userId: member.id, roleId: role.id }, 'Delayed auto-role assignment skipped'));
        }, entry.delayMs).unref?.();
      } else {
        await member.roles.add(role.id, 'Auto-role');
      }
    } catch (error) {
      logger.warn({ err: error, guildId: member.guild.id, roleId: role.id }, 'Auto-role assignment failed');
    }
  }
}

// ────────────────────────────────────────────────────────────
// Persistent roles
// ────────────────────────────────────────────────────────────

const PERSISTED_ROLES_MEMORY = new Map(); // guildId -> Map<userId, Set<roleId>>

export async function savePersistedRoles(member) {
  const doc = await getGuildConfig(member.guild.id).catch(() => null);
  if (!doc) return;
  const feature = doc.features?.persistent_roles;
  if (feature?.enabled === false) return;
  const tracked = feature?.config?.roles ?? [];
  if (tracked.length === 0) return;

  const memberRoles = new Set(member.roles.cache.keys());
  const held = tracked.filter((id) => memberRoles.has(id));
  if (held.length === 0) return;

  if (!PERSISTED_ROLES_MEMORY.has(member.guild.id)) PERSISTED_ROLES_MEMORY.set(member.guild.id, new Map());
  PERSISTED_ROLES_MEMORY.get(member.guild.id).set(member.id, held);
}

export async function restorePersistedRoles(member) {
  const doc = await getGuildConfig(member.guild.id).catch(() => null);
  if (!doc) return;
  const feature = doc.features?.persistent_roles;
  if (feature?.enabled === false) return;
  const tracked = new Set(feature?.config?.roles ?? []);
  if (tracked.size === 0) return;

  const stored = PERSISTED_ROLES_MEMORY.get(member.guild.id)?.get(member.id);
  if (!stored) return;
  const bot = member.guild.members.me;

  for (const roleId of stored) {
    if (!tracked.has(roleId)) continue;
    const role = member.guild.roles.cache.get(roleId);
    if (!role || !bot || !canManageRole(member.guild, bot, role)) continue;
    await member.roles.add(role.id, 'Persistent role restore').catch((err) =>
      logger.warn({ err, guildId: member.guild.id, roleId }, 'Persistent role restore failed'),
    );
  }
}

// ────────────────────────────────────────────────────────────
// Tag role
// ────────────────────────────────────────────────────────────

export async function evaluateTagRole(member) {
  const doc = await getGuildConfig(member.guild.id).catch(() => null);
  const cfg = doc?.features?.tag_role;
  if (!cfg || cfg.enabled === false || !cfg.config?.roleId || !cfg.config?.tag) return;

  const tag = String(cfg.config.tag).toLowerCase();
  const hasTag = (member.user.presence?.activities ?? []).some((a) =>
    `${a.name ?? ''} ${a.state ?? ''}`.toLowerCase().includes(tag),
  );
  const role = member.guild.roles.cache.get(cfg.config.roleId);
  if (!role) return;
  const currentlyHas = member.roles.cache.has(role.id);

  if (hasTag && !currentlyHas) {
    await member.roles.add(role.id, `Tag role: ${cfg.config.tag}`).catch(() => {});
  } else if (!hasTag && currentlyHas) {
    await member.roles.remove(role.id, `Tag role removed: ${cfg.config.tag}`).catch(() => {});
  }
}

// ────────────────────────────────────────────────────────────
// Factions
// ────────────────────────────────────────────────────────────

export async function setFaction(member, factionName) {
  const doc = await getGuildConfig(member.guild.id).catch(() => null);
  const cfg = doc?.features?.factions;
  if (!cfg?.enabled || !cfg.config?.factions) throw new Error('Factions are disabled on this server.');

  const target = cfg.config.factions.find(
    (f) => f.name.toLowerCase() === String(factionName).toLowerCase(),
  );
  if (!target) throw new Error(`No faction named "${factionName}".`);

  const role = member.guild.roles.cache.get(target.roleId);
  if (!role) throw new Error('Faction role not found.');
  const bot = member.guild.members.me;
  if (!bot || !canManageRole(member.guild, bot, role)) {
    throw new Error('Nexus cannot manage that faction role.');
  }

  const otherIds = cfg.config.factions
    .map((f) => f.roleId)
    .filter((id) => id !== target.roleId);

  for (const id of otherIds) {
    if (member.roles.cache.has(id)) {
      await member.roles.remove(id, 'Faction switch').catch(() => {});
    }
  }
  await member.roles.add(role.id, `Faction: ${target.name}`);
  return target;
}

export async function leaveFaction(member) {
  const doc = await getGuildConfig(member.guild.id).catch(() => null);
  const cfg = doc?.features?.factions;
  if (!cfg?.enabled) return;
  const roleIds = (cfg.config?.factions ?? []).map((f) => f.roleId);
  for (const id of roleIds) {
    if (member.roles.cache.has(id)) await member.roles.remove(id, 'Leave faction').catch(() => {});
  }
}