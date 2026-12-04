import { Events, ActivityType } from 'discord.js';
import { logger } from '../global_addons/error_logger.js';
import { Guild } from '../../data/schemas/models/Guild.js';

export default {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    logger.info(`Nexus online as ${client.user.tag} (${client.user.id})`);
    logger.info(`Connected to ${client.guilds.cache.size} guild(s)`);
    logger.info(`Serving ${client.users.cache.size} cached user(s)`);

    try {
      client.user.setPresence({
        activities: [
          {
            name: `${client.guilds.cache.size} servers · /help`,
            type: ActivityType.Watching,
          },
        ],
        status: 'online',
      });
    } catch (error) {
      logger.warn({ err: error }, 'Failed to set presence');
    }

    let synced = 0;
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
      } catch (error) {
        logger.error({ err: error, guildId }, 'Failed to sync guild config');
        failed++;
      }
    }

    logger.info(`Synced ${synced} guild config document(s)${failed ? ` (${failed} failed)` : ''}`);
    logger.info('Ready initialization complete.');
  },
};