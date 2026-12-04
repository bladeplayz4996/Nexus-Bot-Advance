import { Events } from 'discord.js';
import { handleMemberUpdate } from '../features/welcome_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.GuildMemberUpdate,
  async execute(oldMember, newMember) {
    await handleMemberUpdate(oldMember, newMember).catch((err) =>
      logError(err, { action: 'events.guildMemberUpdate', guildId: newMember.guild.id, userId: newMember.id }),
    );
  },
};