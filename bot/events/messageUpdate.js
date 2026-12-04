import { Events } from 'discord.js';
import { logMessageUpdate } from '../features/logs_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.MessageUpdate,
  async execute(oldMessage, newMessage) {
    if (!newMessage.guild) return;
    if (oldMessage.partial) await oldMessage.fetch().catch(() => {});
    if (newMessage.partial) await newMessage.fetch().catch(() => {});
    await logMessageUpdate(oldMessage, newMessage).catch((err) =>
      logError(err, { action: 'events.messageUpdate', guildId: newMessage.guild?.id }),
    );
  },
};