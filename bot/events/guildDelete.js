import { Events } from 'discord.js';
import { logger } from '../global_addons/error_logger.js';
import { Guild } from '../../data/schemas/models/Guild.js';
import { GuildSnapshot } from '../../data/schemas/models/GuildSnapshot.js';

export default {
  name: Events.GuildDelete,
  async execute(guild) {
    logger.info(`Removed from guild "${guild.name}" (${guild.id})`);
    try {
      await Guild.updateOne({ guildId: guild.id }, { $set: { botPresent: false } });
      await GuildSnapshot.deleteOne({ guildId: guild.id });
    } catch (error) {
      logger.warn({ err: error, guildId: guild.id }, 'Failed to clean up after removal');
    }
  },
};