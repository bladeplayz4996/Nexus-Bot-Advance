/**
 * Nexus — guild_access middleware
 *
 * requireGuildAccess:
 *   1. Loads the guild doc from MongoDB
 *   2. Rejects if botPresent === false
 *   3. Verifies the session user can manage it per dashboard.accessMode
 *   4. Attaches req.guild (doc) + req.userGuild (session snapshot) for handlers
 *
 * Access rules (dashboard.accessMode):
 *   'owner'  → guild owner only
 *   'admins' → owner OR Administrator OR ManageGuild (default)
 *   'roles'  → owner OR Administrator OR ManageGuild OR one of
 *              dashboard.staffRoles / dashboard.adminRoles
 *
 * Guild list freshness:
 *   - session.guilds is a login-time snapshot.
 *   - We refresh it via fetchUserGuilds() before writes when it is > 60s old.
 *   - GET /api/guilds always refreshes (see guild_routes).
 */

import { Guild } from '../../../data/schemas/models/Guild.js';
import { fetchUserGuilds, fetchGuildMember } from '../discord_oauth.js';
import { logger } from '../../../bot/global_addons/error_logger.js';

const ADMIN = 0x8n;
const MANAGE_GUILD = 0x20n;

const GUILDS_REFRESH_TTL_MS = 60_000;
const ROLE_CHECK_TTL_MS = 5 * 60_000;

async function refreshSessionGuilds(session) {
  const age = Date.now() - (session.guildsRefreshedAt ?? 0);
  if (age < GUILDS_REFRESH_TTL_MS) return;

  try {
    const guilds = await fetchUserGuilds(session.accessToken);
    session.guilds = guilds.map((g) => ({
      id: g.id,
      name: g.name,
      icon: g.icon,
      owner: !!g.owner,
      permissions: g.permissions,
      features: g.features ?? [],
    }));
    session.guildsRefreshedAt = Date.now();
  } catch (err) {
    logger.warn({ err, userId: session.userId }, 'Failed to refresh session guilds');
  }
}

function hasBit(permissionsStr, bit) {
  try {
    const perms = BigInt(permissionsStr ?? '0');
    return (perms & bit) !== 0n;
  } catch {
    return false;
  }
}

async function canManageViaRoles(session, guildId, guildDoc) {
  const cache = session.roleCache?.[guildId];
  if (cache && Date.now() - cache.at < ROLE_CHECK_TTL_MS) return cache.ok;

  try {
    const member = await fetchGuildMember(session.accessToken, guildId);
    const userRoles = new Set(member.roles ?? []);
    const allowed = [
      ...(guildDoc.dashboard?.staffRoles ?? []),
      ...(guildDoc.dashboard?.adminRoles ?? []),
    ];
    const ok = allowed.some((id) => userRoles.has(id));
    if (!session.roleCache) session.roleCache = {};
    session.roleCache[guildId] = { ok, at: Date.now() };
    return ok;
  } catch (err) {
    logger.debug({ err, guildId, userId: session.userId }, 'Role-based access check failed');
    return false;
  }
}

async function verifyAccess(session, guildDoc, userGuild) {
  // Owner always permitted
  if (userGuild.owner) return { ok: true };

  const accessMode = guildDoc.dashboard?.accessMode ?? 'admins';
  const isAdmin = hasBit(userGuild.permissions, ADMIN);
  const isManager = hasBit(userGuild.permissions, MANAGE_GUILD);

  if (accessMode === 'owner') {
    return { ok: false, reason: 'owner_only' };
  }
  if (accessMode === 'admins') {
    return isAdmin || isManager
      ? { ok: true }
      : { ok: false, reason: 'insufficient_permissions' };
  }
  if (accessMode === 'roles') {
    if (isAdmin || isManager) return { ok: true };
    const rolesOk = await canManageViaRoles(session, guildDoc.guildId, guildDoc);
    return rolesOk
      ? { ok: true }
      : { ok: false, reason: 'insufficient_roles' };
  }
  return { ok: false, reason: 'unknown_access_mode' };
}

export async function requireGuildAccess(req, res, next) {
  try {
    const { guildId } = req.params;
    if (!/^\d{17,20}$/.test(guildId ?? '')) {
      return res.status(400).json({ error: 'bad_guild_id', message: 'Invalid guild ID.' });
    }

    const guildDoc = await Guild.findOne({ guildId });
    if (!guildDoc) {
      return res.status(404).json({ error: 'guild_not_found', message: 'Guild not found.' });
    }
    if (guildDoc.botPresent === false) {
      return res.status(409).json({
        error: 'bot_not_present',
        message: 'Nexus is not currently in this guild. Reinvite the bot to continue.',
      });
    }

    // Refresh session guilds if stale (writes and reads both benefit)
    await refreshSessionGuilds(req.session);

    const userGuild = req.session.guilds?.find((g) => g.id === guildId);
    if (!userGuild) {
      return res.status(403).json({
        error: 'not_a_member',
        message: 'You are not a member of this guild.',
      });
    }

    const access = await verifyAccess(req.session, guildDoc, userGuild);
    if (!access.ok) {
      return res.status(403).json({
        error: 'forbidden',
        reason: access.reason,
        message: 'You do not have permission to manage this guild.',
      });
    }

    req.guild = guildDoc;
    req.userGuild = userGuild;
    next();
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId }, 'Guild access check failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to verify access.' });
  }
}