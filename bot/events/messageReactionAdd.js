import { Events } from 'discord.js';
import { handleReactionAdd } from '../features/starboard_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.MessageReactionAdd,
  async execute(reaction, user) {
    if (reaction.partial) await reaction.fetch().catch(() => {});
    await handleReactionAdd(reaction, user).catch((err) =>
      logError(err, {
        action: 'events.messageReactionAdd',
        guildId: reaction.message.guildId,
        userId: user.id,
      }),
    );
  },
};