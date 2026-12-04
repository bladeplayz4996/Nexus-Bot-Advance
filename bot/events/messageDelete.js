import { Events } from 'discord.js';
import { handleSourceDeleted } from '../features/starboard_feature.js';
import { logMessageDelete } from '../features/logs_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.MessageDelete,
  async execute(message) {
    if (!message.guild) return;
    await Promise.allSettled([
      handleSourceDeleted(message),
      logMessageDelete(message),
    ]).then((results) => {
      for (const r of results) {
        if (r.status === 'rejected') {
          logError(r.reason, { action: 'events.messageDelete', guildId: message.guild.id });
        }
      }
    });
  },
};