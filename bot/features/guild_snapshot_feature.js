/**
 * Nexus — guild_snapshot_feature.js
 *
 * Thin wrapper around snapshot_sync with rate-limited per-guild refresh.
 * Debounces bursts of channel/role events to one DB write per guild per 30s.
 */

import { upsertSnapshot } from '../../data/schemas/snapshot_sync.js';
import { logger } from '../global_addons/error_logger.js';

const pending = new Map(); // guildId -> { timer, lastRun }

const DEBOUNCE_MS = 30_000;

export function scheduleSnapshotRefresh(guild) {
  if (!guild) return;
  const existing = pending.get(guild.id);
  if (existing?.timer) return;

  const timer = setTimeout(async () => {
    pending.delete(guild.id);
    try {
      await upsertSnapshot(guild);
    } catch (err) {
      logger.warn({ err, guildId: guild.id }, 'Snapshot refresh failed');
    }
  }, DEBOUNCE_MS);
  timer.unref?.();

  pending.set(guild.id, { timer });
}

export async function refreshNow(guild) {
  return upsertSnapshot(guild);
}