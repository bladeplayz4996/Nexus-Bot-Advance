import { Events } from 'discord.js';
import { handleReactionRemove } from '../features/starboard_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.MessageReactionRemove,
  async execute(reaction, user) {
    if (reaction.partial) await reaction.fetch().catch(() => {});
    await handleReactionRemove(reaction, user).catch((err) =>
      logError(err, {
        action: 'events.messageReactionRemove',
        guildId: reaction.message.guildId,
        userId: user.id,
      }),
    );
  },
};