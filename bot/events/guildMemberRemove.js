import { Events } from 'discord.js';
import { handleMemberRemove } from '../features/welcome_feature.js';
import { savePersistedRoles } from '../features/role_engagement_feature.js';
import { logMemberLeave } from '../features/logs_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.GuildMemberRemove,
  async execute(member) {
    if (!member.guild) return;
    const tasks = [
      savePersistedRoles(member),
      handleMemberRemove(member),
      logMemberLeave(member),
    ];
    const results = await Promise.allSettled(tasks);
    for (const r of results) {
      if (r.status === 'rejected') {
        logError(r.reason, { action: 'events.guildMemberRemove', guildId: member.guild.id, userId: member.id });
      }
    }
  },
};