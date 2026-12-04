/**
 * Nexus — guild_routes.js
 *
 *   GET   /api/guilds                                 list manageable guilds
 *   GET   /api/guilds/:guildId                        full guild config
 *   PATCH /api/guilds/:guildId                        update top-level settings
 *   GET   /api/guilds/:guildId/features               all feature configs
 *   GET   /api/guilds/:guildId/features/:key          one feature
 *   PATCH /api/guilds/:guildId/features/:key          update feature
 *   GET   /api/guilds/:guildId/commands               command settings
 *   PATCH /api/guilds/:guildId/commands/:name         update command
 *   GET   /api/guilds/:guildId/audit                  recent audit entries
 *
 * All /:guildId/* routes are gated by requireGuildAccess.
 * Writes emit an audit log entry (source: 'dashboard').
 */

import express from 'express';
import { Guild } from '../../data/schemas/models/Guild.js';
import { AuditLog } from '../../data/schemas/models/AuditLog.js';
import { fetchUserGuilds } from './discord_oauth.js';
import { requireGuildAccess } from './middleware/guild_access.js';
import {
  validate, guildUpdateSchema, featureUpdateSchema, commandUpdateSchema,
} from './validation.js';
import { logger, auditAction } from '../../bot/global_addons/error_logger.js';

const router = express.Router();

// ────────────────────────────────────────────────────────────
// GET /api/guilds — list manageable guilds
// ────────────────────────────────────────────────────────────

router.get('/', async (req, res) => {
  try {
    // Always refresh the guild snapshot on the list endpoint
    let userGuilds;
    try {
      userGuilds = await fetchUserGuilds(req.session.accessToken);
      req.session.guilds = userGuilds.map((g) => ({
        id: g.id,
        name: g.name,
        icon: g.icon,
        owner: !!g.owner,
        permissions: g.permissions,
        features: g.features ?? [],
      }));
      req.session.guildsRefreshedAt = Date.now();
    } catch (err) {
      logger.warn({ err, userId: req.session.userId }, 'Guild list refresh failed — using cached');
      userGuilds = req.session.guilds ?? [];
    }

    const guildIds = userGuilds.map((g) => g.id);
    if (guildIds.length === 0) {
      return res.json({ ok: true, data: { guilds: [] } });
    }

    // Bot is present where a doc exists and hasn't been marked removed.
    const botGuilds = await Guild.find({
      guildId: { $in: guildIds },
      botPresent: { $ne: false },
    }).lean();
    const botGuildMap = new Map(botGuilds.map((g) => [g.guildId, g]));

    const result = [];
    for (const ug of userGuilds) {
      const guildDoc = botGuildMap.get(ug.id);
      if (!guildDoc) continue;

      // Owner / Admin / ManageGuild fast-path; roles handled lazily on access.
      const perms = BigInt(ug.permissions ?? '0');
      const canManageFast =
        ug.owner ||
        (perms & 0x8n) !== 0n ||
        (perms & 0x20n) !== 0n;

      // In 'roles' mode we surface the guild but tag it — the actual role check
      // happens when the user opens it (requireGuildAccess middleware).
      if (!canManageFast && (guildDoc.dashboard?.accessMode ?? 'admins') !== 'roles') continue;

      result.push({
        id: ug.id,
        name: ug.name,
        icon: ug.icon,
        owner: !!ug.owner,
        permissions: ug.permissions,
        accessMode: guildDoc.dashboard?.accessMode ?? 'admins',
        botPresent: true,
        memberCount: null, // not cached at the API layer; UI can show name/icon
        config: {
          prefix: guildDoc.prefix,
          language: guildDoc.language,
          timezone: guildDoc.timezone,
        },
      });
    }

    res.json({ ok: true, data: { guilds: result } });
  } catch (err) {
    logger.error({ err, userId: req.session.userId }, 'Failed to list manageable guilds');
    res.status(500).json({ error: 'internal_error', message: 'Failed to list guilds.' });
  }
});

// ────────────────────────────────────────────────────────────
// All routes below require guild access
// ────────────────────────────────────────────────────────────

router.use('/:guildId', requireGuildAccess);

// GET /api/guilds/:guildId — full config
router.get('/:guildId', (req, res) => {
  const g = req.guild;
  res.json({
    ok: true,
    data: {
      guildId: g.guildId,
      name: g.name,
      iconUrl: g.iconUrl,
      prefix: g.prefix,
      language: g.language,
      timezone: g.timezone,
      dashboard: g.dashboard ?? { accessMode: 'admins', staffRoles: [], adminRoles: [] },
      features: g.features ?? {},
      commandSettings: g.commandSettings ?? {},
      userAccess: {
        owner: !!req.userGuild.owner,
        permissions: req.userGuild.permissions,
      },
    },
  });
});

// PATCH /api/guilds/:guildId
router.patch('/:guildId', validate(guildUpdateSchema), async (req, res) => {
  try {
    const updates = req.validated;
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'no_fields', message: 'No update fields supplied.' });
    }

    const patch = {};
    for (const [key, value] of Object.entries(updates)) {
      if (key === 'dashboard') {
        for (const [dKey, dVal] of Object.entries(value)) {
          patch[`dashboard.${dKey}`] = dVal;
        }
      } else {
        patch[key] = value;
      }
    }
    if (updates.dashboard?.accessMode) {
      patch['dashboard.accessMode'] = updates.dashboard.accessMode;
    }

    const updated = await Guild.findOneAndUpdate(
      { guildId: req.params.guildId },
      { $set: patch },
      { new: true },
    );

    auditAction({
      guildId: req.params.guildId,
      userId: req.session.userId,
      userTag: req.session.user?.username ?? '',
      source: 'dashboard',
      action: 'config.guild.update',
      target: req.params.guildId,
      metadata: { keys: Object.keys(patch) },
      ip: req.ip,
    }).catch(() => {});

    res.json({
      ok: true,
      data: {
        guildId: updated.guildId,
        prefix: updated.prefix,
        language: updated.language,
        timezone: updated.timezone,
        dashboard: updated.dashboard,
      },
    });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId }, 'Guild update failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to update guild settings.' });
  }
});

// GET /api/guilds/:guildId/features
router.get('/:guildId/features', (req, res) => {
  res.json({ ok: true, data: { features: req.guild.features ?? {} } });
});

// GET /api/guilds/:guildId/features/:key
router.get('/:guildId/features/:key', (req, res) => {
  const { key } = req.params;
  const feature = (req.guild.features ?? {})[key];
  if (!feature) {
    return res.status(404).json({ error: 'feature_not_found', message: `Feature "${key}" not configured.` });
  }
  res.json({ ok: true, data: { key, enabled: feature.enabled !== false, config: feature.config ?? {} } });
});

// PATCH /api/guilds/:guildId/features/:key
router.patch('/:guildId/features/:key', validate(featureUpdateSchema), async (req, res) => {
  try {
    const { key } = req.params;
    if (!/^[a-z0-9_]{1,50}$/.test(key)) {
      return res.status(400).json({ error: 'bad_feature_key', message: 'Invalid feature key.' });
    }
    const { enabled, config } = req.validated;
    if (enabled === undefined && config === undefined) {
      return res.status(400).json({ error: 'no_fields', message: 'Provide enabled and/or config.' });
    }

    const patch = {};
    if (enabled !== undefined) patch[`features.${key}.enabled`] = enabled;
    if (config !== undefined) patch[`features.${key}.config`] = config;

    await Guild.updateOne({ guildId: req.params.guildId }, { $set: patch });

    auditAction({
      guildId: req.params.guildId,
      userId: req.session.userId,
      userTag: req.session.user?.username ?? '',
      source: 'dashboard',
      action: 'config.feature.update',
      target: key,
      metadata: { enabled, keys: config ? Object.keys(config) : [] },
      ip: req.ip,
    }).catch(() => {});

    const updated = await Guild.findOne({ guildId: req.params.guildId }).lean();
    const feature = (updated.features ?? {})[key];
    res.json({
      ok: true,
      data: { key, enabled: feature?.enabled !== false, config: feature?.config ?? {} },
    });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId, featureKey: req.params.key }, 'Feature update failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to update feature.' });
  }
});

// GET /api/guilds/:guildId/commands
router.get('/:guildId/commands', (req, res) => {
  res.json({ ok: true, data: { commandSettings: req.guild.commandSettings ?? {} } });
});

// PATCH /api/guilds/:guildId/commands/:name
router.patch('/:guildId/commands/:name', validate(commandUpdateSchema), async (req, res) => {
  try {
    const { name } = req.params;
    if (!/^[a-z0-9_-]{1,32}$/.test(name)) {
      return res.status(400).json({ error: 'bad_command_name', message: 'Invalid command name.' });
    }
    if (Object.keys(req.validated).length === 0) {
      return res.status(400).json({ error: 'no_fields', message: 'No update fields supplied.' });
    }

    const patch = {};
    for (const [k, v] of Object.entries(req.validated)) {
      patch[`commandSettings.${name}.${k}`] = v;
    }

    await Guild.updateOne({ guildId: req.params.guildId }, { $set: patch });

    auditAction({
      guildId: req.params.guildId,
      userId: req.session.userId,
      userTag: req.session.user?.username ?? '',
      source: 'dashboard',
      action: 'config.command.update',
      target: name,
      metadata: { keys: Object.keys(req.validated) },
      ip: req.ip,
    }).catch(() => {});

    const updated = await Guild.findOne({ guildId: req.params.guildId }).lean();
    res.json({
      ok: true,
      data: { name, setting: (updated.commandSettings ?? {})[name] ?? {} },
    });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId, command: req.params.name }, 'Command update failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to update command settings.' });
  }
});

// GET /api/guilds/:guildId/audit
router.get('/:guildId/audit', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit ?? '25', 10) || 25, 100);
    const action = typeof req.query.action === 'string' ? req.query.action : null;
    const userId = typeof req.query.userId === 'string' ? req.query.userId : null;

    const query = { guildId: req.params.guildId };
    if (action) query.action = { $regex: new RegExp(`^${action.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) };
    if (userId) query.userId = userId;

    const rows = await AuditLog.find(query).sort({ createdAt: -1 }).limit(limit).lean();
    res.json({ ok: true, data: { entries: rows, limit } });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId }, 'Audit query failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to fetch audit log.' });
  }
});

export default router;