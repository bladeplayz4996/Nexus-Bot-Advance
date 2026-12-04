/**
 * Nexus — validation.js
 *
 * Zod schemas for every dashboard write payload, plus a middleware factory.
 * Strict shapes: unknown top-level keys are rejected to catch typos like
 * `enable: true` (should be `enabled`).
 *
 * Validation failures return a structured response:
 *   { error: 'validation_failed', message, issues: [{ path, message }] }
 */

import { z } from 'zod';

const snowflake = z.string().regex(/^\d{17,20}$/, 'Must be a Discord snowflake (17–20 digits)');
const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a hex color like #8B5CF6');

// ────────────────────────────────────────────────────────────
// Guild-level settings
// ────────────────────────────────────────────────────────────

export const guildUpdateSchema = z
  .object({
    prefix: z.string().min(1).max(5).optional(),
    language: z.string().min(2).max(10).optional(),
    timezone: z.string().min(1).max(50).optional(),
    dashboard: z
      .object({
        accessMode: z.enum(['owner', 'admins', 'roles']).optional(),
        staffRoles: z.array(snowflake).max(50).optional(),
        adminRoles: z.array(snowflake).max(50).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

// ────────────────────────────────────────────────────────────
// Feature settings (per-feature config is loose — validated at write time by
// each feature's own logic; enforced rigidly in STEP 16 when UI forms exist)
// ────────────────────────────────────────────────────────────

export const featureUpdateSchema = z
  .object({
    enabled: z.boolean().optional(),
    config: z.record(z.unknown()).optional(),
  })
  .strict();

// ────────────────────────────────────────────────────────────
// Per-command settings
// ────────────────────────────────────────────────────────────

export const commandUpdateSchema = z
  .object({
    enabled: z.boolean().optional(),
    cooldown: z.number().int().min(0).max(3_600_000).optional(),
    allowedRoles: z.array(snowflake).max(100).optional(),
    deniedRoles: z.array(snowflake).max(100).optional(),
    allowedChannels: z.array(snowflake).max(100).optional(),
    deniedChannels: z.array(snowflake).max(100).optional(),
  })
  .strict();

// ────────────────────────────────────────────────────────────
// Economy settings
// ────────────────────────────────────────────────────────────

export const economyUpdateSchema = z
  .object({
    currencyName: z.string().min(1).max(30).optional(),
    currencySymbol: z.string().min(1).max(10).optional(),
    startingWallet: z.number().int().min(0).max(1_000_000).optional(),
    startingBank: z.number().int().min(0).max(1_000_000).optional(),
    bankCapacity: z.number().int().min(0).max(100_000_000).optional(),
    cooldowns: z
      .object({
        work: z.number().int().min(0).max(86_400_000).optional(),
        daily: z.number().int().min(0).max(86_400_000).optional(),
        crime: z.number().int().min(0).max(86_400_000).optional(),
        rob: z.number().int().min(0).max(86_400_000).optional(),
        hunt: z.number().int().min(0).max(86_400_000).optional(),
        fish: z.number().int().min(0).max(86_400_000).optional(),
      })
      .strict()
      .optional(),
    work: z
      .object({
        min: z.number().int().min(0).max(1_000_000).optional(),
        max: z.number().int().min(0).max(1_000_000).optional(),
      })
      .strict()
      .optional(),
    daily: z
      .object({
        amount: z.number().int().min(0).max(1_000_000).optional(),
        streakBonus: z.number().int().min(0).max(1_000_000).optional(),
      })
      .strict()
      .optional(),
    crime: z
      .object({
        min: z.number().int().min(0).max(1_000_000).optional(),
        max: z.number().int().min(0).max(1_000_000).optional(),
        failChance: z.number().min(0).max(1).optional(),
        fineMin: z.number().int().min(0).max(1_000_000).optional(),
        fineMax: z.number().int().min(0).max(1_000_000).optional(),
      })
      .strict()
      .optional(),
    rob: z
      .object({
        successChance: z.number().min(0).max(1).optional(),
        minTargetWallet: z.number().int().min(0).optional(),
        fineMin: z.number().int().min(0).optional(),
        fineMax: z.number().int().min(0).optional(),
      })
      .strict()
      .optional(),
    hunt: z
      .object({
        min: z.number().int().min(0).optional(),
        max: z.number().int().min(0).optional(),
      })
      .strict()
      .optional(),
    fish: z
      .object({
        min: z.number().int().min(0).optional(),
        max: z.number().int().min(0).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

// ────────────────────────────────────────────────────────────
// Shop items
// ────────────────────────────────────────────────────────────

export const shopItemCreateSchema = z
  .object({
    name: z.string().min(1).max(80),
    price: z.number().int().min(0).max(100_000_000),
    type: z.enum(['role', 'custom']).default('custom'),
    description: z.string().max(1000).optional().default(''),
    imageUrl: z.string().url().max(2048).nullable().optional().default(null),
    stock: z.number().int().min(0).max(100_000).nullable().optional().default(null),
    roleId: snowflake.nullable().optional().default(null),
    roleDuration: z.number().int().min(0).max(30 * 24 * 60 * 60 * 1000).nullable().optional().default(null),
    enabled: z.boolean().optional().default(true),
  })
  .strict();

export const shopItemUpdateSchema = shopItemCreateSchema.partial();

// ────────────────────────────────────────────────────────────
// Middleware factory
// ────────────────────────────────────────────────────────────

export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        error: 'validation_failed',
        message: 'Request body is invalid.',
        issues: result.error.issues.map((i) => ({
          path: i.path.join('.') || '(root)',
          message: i.message,
        })),
      });
    }
    req.validated = result.data;
    next();
  };
}

// Also exported for direct use in queries where middleware is overkill.
export { z, snowflake, hexColor };