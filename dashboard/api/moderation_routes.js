/**
 * Nexus — moderation_routes.js
 *
 * Read-only moderation views. Mounted at /api/guilds/:guildId so it shares
 * requireGuildAccess.
 *
 *   GET /moderation/warnings?userId=&limit=
 *   GET /moderation/cases?type=&userId=&limit=
 */

import express from 'express';
import { ModerationCase } from '../../data/schemas/models/ModerationCase.js';
import { logger } from '../../bot/global_addons/error_logger.js';

const router = express.Router({ mergeParams: true });

router.get('/moderation/warnings', async (req, res) => {
  try {
    const query = { guildId: req.params.guildId, type: 'warn' };
    if (typeof req.query.userId === 'string' && /^\d{17,20}$/.test(req.query.userId)) {
      query.targetId = req.query.userId;
    }
    const limit = Math.min(Math.max(1, parseInt(req.query.limit ?? '50', 10) || 50), 200);
    const rows = await ModerationCase.find(query).sort({ caseId: -1 }).limit(limit).lean();
    res.json({ ok: true, data: { warnings: rows, limit } });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId }, 'Warnings query failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to list warnings.' });
  }
});

router.get('/moderation/cases', async (req, res) => {
  try {
    const query = { guildId: req.params.guildId };
    if (typeof req.query.type === 'string' && /^[a-z_]{2,30}$/.test(req.query.type)) {
      query.type = req.query.type;
    }
    if (typeof req.query.userId === 'string' && /^\d{17,20}$/.test(req.query.userId)) {
      query.targetId = req.query.userId;
    }
    const limit = Math.min(Math.max(1, parseInt(req.query.limit ?? '50', 10) || 50), 200);
    const rows = await ModerationCase.find(query).sort({ caseId: -1 }).limit(limit).lean();
    res.json({ ok: true, data: { cases: rows, limit } });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId }, 'Cases query failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to list cases.' });
  }
});

export default router;