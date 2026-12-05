import { Events } from 'discord.js';
import { logger } from '../global_addons/error_logger.js';
import { Guild } from '../../data/schemas/models/Guild.js';
import { upsertSnapshot } from '../../data/schemas/snapshot_sync.js';

export default {
  name: Events.GuildCreate,
  async execute(guild) {
    logger.info(`Joined guild "${guild.name}" (${guild.id}) — ${guild.memberCount} members`);
    try {
      await Guild.findOneAndUpdate(
        { guildId: guild.id },
        {
          $setOnInsert: { guildId: guild.id },
          $set: {
            name: guild.name,
            iconUrl: guild.iconURL({ size: 128 }),
            botPresent: true,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      await upsertSnapshot(guild);
    } catch (error) {
      logger.error({ err: error, guildId: guild.id }, 'Failed to create guild config');
    }
  },
};