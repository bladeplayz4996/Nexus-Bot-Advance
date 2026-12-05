/**
 * Nexus — snapshot_routes.js
 *
 *   GET /api/guilds/:guildId/snapshot → { channels, roles, updatedAt, stale }
 */

import express from 'express';
import { GuildSnapshot } from '../../data/schemas/models/GuildSnapshot.js';
import { logger } from '../../bot/global_addons/error_logger.js';

const router = express.Router({ mergeParams: true });

const STALE_MS = 30 * 60_000;

router.get('/snapshot', async (req, res) => {
  try {
    const snap = await GuildSnapshot.findOne({ guildId: req.params.guildId }).lean();
    if (!snap) {
      return res.json({
        ok: true,
        data: { channels: [], roles: [], updatedAt: null, stale: true, missing: true },
      });
    }
    const updatedAt = snap.updatedAt ? new Date(snap.updatedAt).getTime() : 0;
    res.json({
      ok: true,
      data: {
        channels: snap.channels ?? [],
        roles: snap.roles ?? [],
        updatedAt: snap.updatedAt,
        stale: Date.now() - updatedAt > STALE_MS,
      },
    });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId }, 'Snapshot query failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to load snapshot.' });
  }
});

export default router;