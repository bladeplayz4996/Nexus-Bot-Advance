import { Events } from 'discord.js';
import { logger } from '../global_addons/error_logger.js';
import { Guild } from '../../data/schemas/models/Guild.js';

export default {
  name: Events.GuildDelete,
  async execute(guild) {
    logger.info(`Removed from guild "${guild.name}" (${guild.id})`);

    // Keep the config document for potential re-add; just mark bot as gone.
    try {
      await Guild.updateOne(
        { guildId: guild.id },
        { $set: { botPresent: false } },
      );
    } catch (error) {
      logger.warn({ err: error, guildId: guild.id }, 'Failed to mark bot as removed');
    }
  },
};