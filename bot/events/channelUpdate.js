import { Events } from 'discord.js';
import { logChannelUpdate } from '../features/logs_feature.js';
import { scheduleSnapshotRefresh } from '../features/guild_snapshot_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.ChannelUpdate,
  async execute(oldChannel, newChannel) {
    if (!newChannel.guild) return;
    scheduleSnapshotRefresh(newChannel.guild);
    await logChannelUpdate(oldChannel, newChannel).catch((err) =>
      logError(err, { action: 'events.channelUpdate', guildId: newChannel.guild.id }),
    );
  },
};