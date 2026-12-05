import { Events } from 'discord.js';
import { logRoleDelete } from '../features/logs_feature.js';
import { scheduleSnapshotRefresh } from '../features/guild_snapshot_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.GuildRoleDelete,
  async execute(role) {
    if (!role.guild) return;
    scheduleSnapshotRefresh(role.guild);
    await logRoleDelete(role).catch((err) =>
      logError(err, { action: 'events.roleDelete', guildId: role.guild.id }),
    );
  },
};