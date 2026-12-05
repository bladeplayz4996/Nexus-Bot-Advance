import { Events } from 'discord.js';
import { logChannelDelete } from '../features/logs_feature.js';
import { scheduleSnapshotRefresh } from '../features/guild_snapshot_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.ChannelDelete,
  async execute(channel) {
    if (!channel.guild) return;
    scheduleSnapshotRefresh(channel.guild);
    await logChannelDelete(channel).catch((err) =>
      logError(err, { action: 'events.channelDelete', guildId: channel.guild.id }),
    );
  },
};