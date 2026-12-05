import { Events } from 'discord.js';
import { logRoleCreate } from '../features/logs_feature.js';
import { scheduleSnapshotRefresh } from '../features/guild_snapshot_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.GuildRoleCreate,
  async execute(role) {
    if (!role.guild) return;
    scheduleSnapshotRefresh(role.guild);
    await logRoleCreate(role).catch((err) =>
      logError(err, { action: 'events.roleCreate', guildId: role.guild.id }),
    );
  },
};