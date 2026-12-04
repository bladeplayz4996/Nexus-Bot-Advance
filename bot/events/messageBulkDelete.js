import { Events } from 'discord.js';
import { logBulkDelete } from '../features/logs_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.MessageBulkDelete,
  async execute(messages, channel) {
    await logBulkDelete(messages, channel).catch((err) =>
      logError(err, { action: 'events.messageBulkDelete', guildId: channel?.guild?.id }),
    );
  },
};