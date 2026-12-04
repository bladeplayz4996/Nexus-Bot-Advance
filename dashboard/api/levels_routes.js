/**
 * Nexus — levels_routes.js
 *
 *   GET /levels/leaderboard?limit=
 */

import express from 'express';
import { Leveling } from '../../data/schemas/models/Leveling.js';
import { logger } from '../../bot/global_addons/error_logger.js';

const router = express.Router({ mergeParams: true });

router.get('/levels/leaderboard', async (req, res) => {
  try {
    const limit = Math.min(Math.max(1, parseInt(req.query.limit ?? '25', 10) || 25), 100);
    const rows = await Leveling.find({ guildId: req.params.guildId })
      .sort({ totalXp: -1 })
      .limit(limit)
      .lean();
    res.json({ ok: true, data: { leaderboard: rows, limit } });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId }, 'Leaderboard query failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to fetch leaderboard.' });
  }
});

export default router;