import { Events } from 'discord.js';
import { logRoleUpdate } from '../features/logs_feature.js';
import { scheduleSnapshotRefresh } from '../features/guild_snapshot_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.GuildRoleUpdate,
  async execute(oldRole, newRole) {
    if (!newRole.guild) return;
    scheduleSnapshotRefresh(newRole.guild);
    await logRoleUpdate(oldRole, newRole).catch((err) =>
      logError(err, { action: 'events.roleUpdate', guildId: newRole.guild.id }),
    );
  },
};