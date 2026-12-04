/**
 * Nexus — economy_routes.js
 *
 * Mounted at /api/guilds/:guildId so it shares requireGuildAccess.
 *
 *   GET    /api/guilds/:guildId/economy
 *   PATCH  /api/guilds/:guildId/economy
 *   GET    /api/guilds/:guildId/economy/members
 *   GET    /api/guilds/:guildId/economy/members/:userId/transactions
 *   GET    /api/guilds/:guildId/shop
 *   POST   /api/guilds/:guildId/shop
 *   PATCH  /api/guilds/:guildId/shop/:itemId
 *   DELETE /api/guilds/:guildId/shop/:itemId
 */

import express from 'express';
import mongoose from 'mongoose';
import { Guild } from '../../data/schemas/models/Guild.js';
import { ShopItem } from '../../data/schemas/models/ShopItem.js';
import { Economy } from '../../data/schemas/models/Economy.js';
import { Transaction } from '../../data/schemas/models/Transaction.js';
import {
  validate, economyUpdateSchema, shopItemCreateSchema, shopItemUpdateSchema,
} from './validation.js';
import { logger, auditAction } from '../../bot/global_addons/error_logger.js';

// mergeParams: true so :guildId from the parent (guild_routes) is available.
const router = express.Router({ mergeParams: true });

// ────────────────────────────────────────────────────────────
// GET /economy — read settings
// ────────────────────────────────────────────────────────────

router.get('/economy', (req, res) => {
  const feature = req.guild.features?.economy ?? { enabled: false, config: {} };
  res.json({
    ok: true,
    data: {
      enabled: feature.enabled !== false,
      config: feature.config ?? {},
    },
  });
});

// ────────────────────────────────────────────────────────────
// PATCH /economy — update settings
// ────────────────────────────────────────────────────────────

router.patch('/economy', validate(economyUpdateSchema), async (req, res) => {
  try {
    if (Object.keys(req.validated).length === 0) {
      return res.status(400).json({ error: 'no_fields', message: 'No fields supplied.' });
    }

    const current = req.guild.features?.economy?.config ?? {};
    // Deep-merge so callers can send only the fields they change.
    const merged = {
      ...current,
      ...req.validated,
      cooldowns: { ...(current.cooldowns ?? {}), ...(req.validated.cooldowns ?? {}) },
      work: { ...(current.work ?? {}), ...(req.validated.work ?? {}) },
      daily: { ...(current.daily ?? {}), ...(req.validated.daily ?? {}) },
      crime: { ...(current.crime ?? {}), ...(req.validated.crime ?? {}) },
      rob: { ...(current.rob ?? {}), ...(req.validated.rob ?? {}) },
      hunt: { ...(current.hunt ?? {}), ...(req.validated.hunt ?? {}) },
      fish: { ...(current.fish ?? {}), ...(req.validated.fish ?? {}) },
    };

    await Guild.updateOne(
      { guildId: req.params.guildId },
      {
        $set: {
          'features.economy.enabled': true,
          'features.economy.config': merged,
        },
      },
    );

    auditAction({
      guildId: req.params.guildId,
      userId: req.session.userId,
      userTag: req.session.user?.username ?? '',
      source: 'dashboard',
      action: 'config.economy.update',
      metadata: { keys: Object.keys(req.validated) },
      ip: req.ip,
    }).catch(() => {});

    res.json({ ok: true, data: { enabled: true, config: merged } });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId }, 'Economy update failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to update economy settings.' });
  }
});

// ────────────────────────────────────────────────────────────
// GET /economy/members — paginated member balances
// ────────────────────────────────────────────────────────────

router.get('/economy/members', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page ?? '1', 10) || 1);
    const limit = Math.min(Math.max(1, parseInt(req.query.limit ?? '50', 10) || 50), 100);
    const skip = (page - 1) * limit;

    const [rows, total] = await Promise.all([
      Economy.find({ guildId: req.params.guildId })
        .sort({ wallet: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Economy.countDocuments({ guildId: req.params.guildId }),
    ]);

    res.json({
      ok: true,
      data: {
        members: rows.map((r) => ({
          userId: r.userId,
          wallet: r.wallet ?? 0,
          bank: r.bank ?? 0,
          total: (r.wallet ?? 0) + (r.bank ?? 0),
          stats: r.stats ?? {},
          updatedAt: r.updatedAt,
        })),
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId }, 'Member balances query failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to list balances.' });
  }
});

// ────────────────────────────────────────────────────────────
// GET /economy/members/:userId/transactions
// ────────────────────────────────────────────────────────────

router.get('/economy/members/:userId/transactions', async (req, res) => {
  try {
    const { userId } = req.params;
    if (!/^\d{17,20}$/.test(userId)) {
      return res.status(400).json({ error: 'bad_user_id', message: 'Invalid user ID.' });
    }
    const limit = Math.min(Math.max(1, parseInt(req.query.limit ?? '50', 10) || 50), 100);
    const rows = await Transaction.find({ guildId: req.params.guildId, userId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    res.json({ ok: true, data: { transactions: rows, limit } });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId }, 'Transactions query failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to list transactions.' });
  }
});

// ────────────────────────────────────────────────────────────
// GET /shop — list items
// ────────────────────────────────────────────────────────────

router.get('/shop', async (req, res) => {
  try {
    const items = await ShopItem.find({ guildId: req.params.guildId })
      .sort({ position: 1, createdAt: 1 })
      .lean();
    res.json({ ok: true, data: { items } });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId }, 'Shop list failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to list shop items.' });
  }
});

// ────────────────────────────────────────────────────────────
// POST /shop — create item
// ────────────────────────────────────────────────────────────

router.post('/shop', validate(shopItemCreateSchema), async (req, res) => {
  try {
    const input = req.validated;

    if (input.type === 'role' && !input.roleId) {
      return res.status(400).json({ error: 'validation_failed', message: 'Role items require roleId.' });
    }

    const existing = await ShopItem.findOne({ guildId: req.params.guildId, name: input.name });
    if (existing) {
      return res.status(409).json({ error: 'duplicate_name', message: 'An item with that name already exists.' });
    }

    const item = await ShopItem.create({
      guildId: req.params.guildId,
      name: input.name,
      price: input.price,
      type: input.type,
      description: input.description ?? '',
      imageUrl: input.imageUrl ?? null,
      stock: input.stock ?? null,
      roleId: input.roleId ?? null,
      roleDuration: input.roleDuration ?? null,
      enabled: input.enabled !== false,
    });

    auditAction({
      guildId: req.params.guildId,
      userId: req.session.userId,
      userTag: req.session.user?.username ?? '',
      source: 'dashboard',
      action: 'shop.create',
      target: String(item._id),
      metadata: { name: item.name, price: item.price },
      ip: req.ip,
    }).catch(() => {});

    res.status(201).json({ ok: true, data: { item } });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId }, 'Shop item create failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to create shop item.' });
  }
});

// ────────────────────────────────────────────────────────────
// PATCH /shop/:itemId
// ────────────────────────────────────────────────────────────

router.patch('/shop/:itemId', validate(shopItemUpdateSchema), async (req, res) => {
  try {
    const { itemId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({ error: 'bad_item_id', message: 'Invalid item ID.' });
    }
    if (Object.keys(req.validated).length === 0) {
      return res.status(400).json({ error: 'no_fields', message: 'No update fields supplied.' });
    }

    const updated = await ShopItem.findOneAndUpdate(
      { guildId: req.params.guildId, _id: itemId },
      { $set: req.validated },
      { new: true },
    );
    if (!updated) return res.status(404).json({ error: 'item_not_found', message: 'Item not found.' });

    auditAction({
      guildId: req.params.guildId,
      userId: req.session.userId,
      userTag: req.session.user?.username ?? '',
      source: 'dashboard',
      action: 'shop.update',
      target: itemId,
      metadata: { keys: Object.keys(req.validated) },
      ip: req.ip,
    }).catch(() => {});

    res.json({ ok: true, data: { item: updated } });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId, itemId: req.params.itemId }, 'Shop item update failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to update shop item.' });
  }
});

// ────────────────────────────────────────────────────────────
// DELETE /shop/:itemId
// ────────────────────────────────────────────────────────────

router.delete('/shop/:itemId', async (req, res) => {
  try {
    const { itemId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({ error: 'bad_item_id', message: 'Invalid item ID.' });
    }

    const deleted = await ShopItem.findOneAndDelete({ guildId: req.params.guildId, _id: itemId });
    if (!deleted) return res.status(404).json({ error: 'item_not_found', message: 'Item not found.' });

    auditAction({
      guildId: req.params.guildId,
      userId: req.session.userId,
      userTag: req.session.user?.username ?? '',
      source: 'dashboard',
      action: 'shop.delete',
      target: itemId,
      metadata: { name: deleted.name },
      ip: req.ip,
    }).catch(() => {});

    res.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    logger.error({ err, guildId: req.params.guildId, itemId: req.params.itemId }, 'Shop item delete failed');
    res.status(500).json({ error: 'internal_error', message: 'Failed to delete shop item.' });
  }
});

export default router;