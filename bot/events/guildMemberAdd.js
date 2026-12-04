import { Events } from 'discord.js';
import { handleMemberAdd } from '../features/welcome_feature.js';
import { applyAutoRoles, restorePersistedRoles } from '../features/role_engagement_feature.js';
import { logMemberJoin } from '../features/logs_feature.js';
import { handleMemberJoin as handleRaidProtection } from '../features/anti_raid_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.GuildMemberAdd,
  async execute(member) {

    await handleRaidProtection(member).catch((err) =>
      logError(err, { action: 'events.guildMemberAdd.raid', guildId: member.guild.id, userId: member.id }),
    );

    const tasks = [
      handleMemberAdd(member),
      applyAutoRoles(member),
      restorePersistedRoles(member),
      logMemberJoin(member),
    ];
    const results = await Promise.allSettled(tasks);
    for (const r of results) {
      if (r.status === 'rejected') {
        logError(r.reason, { action: 'events.guildMemberAdd', guildId: member.guild.id, userId: member.id });
      }
    }
  },
};