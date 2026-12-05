import { Events } from 'discord.js';
import { logChannelCreate } from '../features/logs_feature.js';
import { scheduleSnapshotRefresh } from '../features/guild_snapshot_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.ChannelCreate,
  async execute(channel) {
    if (!channel.guild) return;
    scheduleSnapshotRefresh(channel.guild);
    await logChannelCreate(channel).catch((err) =>
      logError(err, { action: 'events.channelCreate', guildId: channel.guild.id }),
    );
  },
};