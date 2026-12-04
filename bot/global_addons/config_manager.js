/**
 * Nexus — config_manager.js
 *
 * Centralized guild-configuration access with a 60-second cache.
 * Features must not call Guild.findOne() directly — they call getGuildConfig(),
 * updateGuildConfig(), or a specialized helper here.
 */

import { Guild } from '../../data/schemas/models/Guild.js';
import { logger } from './error_logger.js';

const CACHE_TTL_MS = 60_000;

const cache = new Map();     // guildId -> { doc, expiresAt }
const pending = new Map();   // guildId -> in-flight Promise

export async function getGuildConfig(guildId, { fresh = false } = {}) {
  if (!guildId) throw new Error('guildId is required');

  if (!fresh) {
    const entry = cache.get(guildId);
    if (entry && entry.expiresAt > Date.now()) return entry.doc;
  }

  if (pending.has(guildId)) return pending.get(guildId);

  const load = (async () => {
    try {
      let doc = await Guild.findOne({ guildId });
      if (!doc) {
        doc = await Guild.create({ guildId });
        logger.info({ guildId }, 'Created default guild config');
      }
      cache.set(guildId, { doc, expiresAt: Date.now() + CACHE_TTL_MS });
      return doc;
    } catch (error) {
      logger.error({ err: error, guildId }, 'Failed to load guild config');
      throw error;
    } finally {
      pending.delete(guildId);
    }
  })();

  pending.set(guildId, load);
  return load;
}

export async function updateGuildConfig(guildId, updates) {
  if (!guildId) throw new Error('guildId is required');
  const doc = await Guild.findOneAndUpdate(
    { guildId },
    { $set: updates },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  cache.set(guildId, { doc, expiresAt: Date.now() + CACHE_TTL_MS });
  return doc;
}

export async function getFeatureConfig(guildId, featureKey) {
  const doc = await getGuildConfig(guildId);
  const raw = doc.features?.[featureKey];
  if (!raw) return { enabled: false, config: {} };
  return {
    enabled: raw.enabled !== false,
    config: raw.config ?? {},
  };
}

export async function isFeatureEnabled(guildId, featureKey) {
  const { enabled } = await getFeatureConfig(guildId, featureKey);
  return enabled;
}

export async function incrementCounter(guildId, counterKey) {
  const doc = await Guild.findOneAndUpdate(
    { guildId },
    { $inc: { [`counters.${counterKey}`]: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  cache.set(guildId, { doc, expiresAt: Date.now() + CACHE_TTL_MS });
  return doc.counters?.[counterKey] ?? 1;
}

// ────────────────────────────────────────────────────────────
// Per-command settings
// ────────────────────────────────────────────────────────────

/**
 * Returns the stored command settings for a guild, or {} if none.
 */
export async function getCommandSettings(guildId, commandName) {
  const doc = await getGuildConfig(guildId);
  return doc.commandSettings?.[commandName] ?? {};
}

/**
 * Replaces the setting object for one command. Caller passes the fully
 * merged object (see /commands subcommands). Schema validation for
 * individual fields is the caller's responsibility.
 */
export async function updateCommandSettings(guildId, commandName, setting) {
  if (!guildId) throw new Error('guildId is required');
  if (!commandName) throw new Error('commandName is required');
  const doc = await Guild.findOneAndUpdate(
    { guildId },
    { $set: { [`commandSettings.${commandName}`]: setting } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  cache.set(guildId, { doc, expiresAt: Date.now() + CACHE_TTL_MS });
  return doc.commandSettings?.[commandName] ?? setting;
}

export function invalidateGuild(guildId) {
  cache.delete(guildId);
}

export function clearConfigCache() {
  cache.clear();
}

const sweepInterval = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(key);
  }
}, 5 * 60_000);
sweepInterval.unref?.();