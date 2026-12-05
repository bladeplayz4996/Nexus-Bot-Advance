/**
 * Nexus — guild_access middleware
 *
 * requireGuildAccess:
 *   1. Loads the guild doc from MongoDB
 *   2. Auto-creates the doc if missing but the user has owner/admin/manage perms
 *      (covers fresh installs / DB resets without requiring a bot restart)
 *   3. Verifies the session user can manage it per dashboard.accessMode
 *   4. Attaches req.guild + req.userGuild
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
    return (BigInt(permissionsStr ?? '0') & bit) !== 0n;
  } catch {
    return false;
  }
}

function hasManagePermissions(userGuild) {
  if (!userGuild) return false;
  if (userGuild.owner) return true;
  if (hasBit(userGuild.permissions, ADMIN)) return true;
  if (hasBit(userGuild.permissions, MANAGE_GUILD)) return true;
  return false;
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
  if (userGuild.owner) return { ok: true };

  const accessMode = guildDoc.dashboard?.accessMode ?? 'admins';
  const isAdmin = hasBit(userGuild.permissions, ADMIN);
  const isManager = hasBit(userGuild.permissions, MANAGE_GUILD);

  if (accessMode === 'owner') return { ok: false, reason: 'owner_only' };
  if (accessMode === 'admins') {
    return isAdmin || isManager
      ? { ok: true }
      : { ok: false, reason: 'insufficient_permissions' };
  }
  if (accessMode === 'roles') {
    if (isAdmin || isManager) return { ok: true };
    const rolesOk = await canManageViaRoles(session, guildDoc.guildId, guildDoc);
    return rolesOk ? { ok: true } : { ok: false, reason: 'insufficient_roles' };
  }
  return { ok: false, reason: 'unknown_access_mode' };
}

export async function requireGuildAccess(req, res, next) {
  try {
    const { guildId } = req.params;
    if (!/^\d{17,20}$/.test(guildId ?? '')) {
      return res.status(400).json({ error: 'bad_guild_id', message: 'Invalid guild ID.' });
    }

    // Refresh session guild list if stale (needed for the auto-create branch).
    await refreshSessionGuilds(req.session);

    const userGuild = req.session.guilds?.find((g) => g.id === guildId);
    if (!userGuild) {
      return res.status(403).json({
        error: 'not_a_member',
        message: 'You are not a member of this guild.',
      });
    }

    let guildDoc = await Guild.findOne({ guildId });

    // ── Auto-create when missing but user is owner/admin/manage_guild ──
    if (!guildDoc) {
      if (!hasManagePermissions(userGuild)) {
        return res.status(404).json({
          error: 'guild_not_initialized',
          message: 'Nexus has not yet synchronized this guild. Invite the bot or wait for the next sync, then refresh.',
          needs_bot: true,
        });
      }

      guildDoc = await Guild.create({
        guildId,
        name: userGuild.name ?? '',
        iconUrl: userGuild.icon
          ? `https://cdn.discordapp.com/icons/${guildId}/${userGuild.icon}.png?size=128`
          : null,
        // botPresent: false until the bot confirms it's actually in the guild.
        botPresent: false,
      });

      logger.info({ guildId, userId: req.session.userId }, 'Auto-created guild config from dashboard access');
    }

    if (guildDoc.botPresent === false) {
      return res.status(409).json({
        error: 'bot_not_present',
        message: 'Nexus is not currently in this guild. Reinvite the bot to continue.',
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