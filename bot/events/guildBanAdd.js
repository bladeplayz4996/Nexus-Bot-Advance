import { Events } from 'discord.js';
import { handleMemberBan } from '../features/welcome_feature.js';
import { logBanAdd } from '../features/logs_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.GuildBanAdd,
  async execute(ban) {
    const tasks = [handleMemberBan(ban.guild, ban.user), logBanAdd(ban)];
    const results = await Promise.allSettled(tasks);
    for (const r of results) {
      if (r.status === 'rejected') {
        logError(r.reason, { action: 'events.guildBanAdd', guildId: ban.guild.id, userId: ban.user.id });
      }
    }
  },
};