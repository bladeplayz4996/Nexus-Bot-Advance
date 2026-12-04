/**
 * Nexus — auto_purge_feature.js
 *
 * Scheduled channel purge. Each channel rule keeps the N most recent
 * messages (or those within maxAgeMs). Runs via the feature scheduler.
 *
 * Config (features.auto_purge.config.channels):
 *   [{ channelId, keepCount, maxAgeMs?, ignorePinned? }]
 */

import { getGuildConfig } from '../global_addons/config_manager.js';
import { logger } from '../global_addons/error_logger.js';

const FOURTEEN_DAYS_MS = 14 * 86400_000;
const FETCH_LIMIT = 100;

export async function tick(client) {
  for (const guild of client.guilds.cache.values()) {
    const doc = await getGuildConfig(guild.id).catch(() => null);
    const cfg = doc?.features?.auto_purge;
    if (!cfg?.enabled) continue;

    const rules = cfg.config?.channels ?? [];
    for (const rule of rules) {
      const channel = guild.channels.cache.get(rule.channelId);
      if (!channel?.isTextBased?.()) continue;

      try {
        const messages = await channel.messages.fetch({ limit: FETCH_LIMIT });
        let candidates = [...messages.values()];

        if (rule.ignorePinned) candidates = candidates.filter((m) => !m.pinned);
        if (rule.maxAgeMs) {
          const cutoff = Date.now() - rule.maxAgeMs;
          candidates = candidates.filter((m) => m.createdTimestamp < cutoff);
        }
        if (rule.keepCount != null && messages.size > rule.keepCount) {
          // Keep the newest `keepCount`; delete the rest
          candidates = candidates.slice(rule.keepCount);
        }

        candidates = candidates.filter((m) => Date.now() - m.createdTimestamp < FOURTEEN_DAYS_MS);

        if (candidates.length === 0) continue;
        await channel.bulkDelete(candidates, true).catch(() => {});
        logger.debug(
          { guildId: guild.id, channelId: channel.id, deleted: candidates.length },
          'Auto purge ran',
        );
      } catch (error) {
        logger.warn({ err: error, guildId: guild.id, channelId: rule.channelId }, 'Auto purge failed');
      }
    }
  }
}