import { Events, ActivityType } from 'discord.js';
import { logger } from '../global_addons/error_logger.js';
import { Guild } from '../../data/schemas/models/Guild.js';
import { upsertSnapshot } from '../../data/schemas/snapshot_sync.js';

export default {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    logger.info(`Nexus online as ${client.user.tag} (${client.user.id})`);
    logger.info(`Connected to ${client.guilds.cache.size} guild(s)`);

    try {
      client.user.setPresence({
        activities: [{ name: `${client.guilds.cache.size} servers · /help`, type: ActivityType.Watching }],
        status: 'online',
      });
    } catch (error) {
      logger.warn({ err: error }, 'Failed to set presence');
    }

    // Guild configs + snapshots
    let synced = 0;
    let snapshots = 0;
    let failed = 0;

    for (const [guildId, guild] of client.guilds.cache) {
      try {
        await Guild.updateOne(
          { guildId },
          {
            $setOnInsert: { guildId },
            $set: {
              name: guild.name,
              iconUrl: guild.iconURL({ size: 128 }),
              botPresent: true,
            },
          },
          { upsert: true, setDefaultsOnInsert: true },
        );
        synced++;

        const snap = await upsertSnapshot(guild);
        if (snap) snapshots++;
      } catch (error) {
        logger.error({ err: error, guildId }, 'Failed to sync guild on ready');
        failed++;
      }
    }

    logger.info(`Synced ${synced} guild config(s), ${snapshots} snapshot(s)${failed ? ` (${failed} failed)` : ''}`);
    logger.info('Ready initialization complete.');
  },
};