/**
 * Nexus — guildUpdate.js
 *
 * Detects guild name / icon / vanity URL changes from the log channel
 * perspective. Actual anti-nuke enforcement for GuildUpdate is done via
 * the audit log entry (GuildUpdate audit event).
 */

import { Events } from 'discord.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { logger } from '../global_addons/error_logger.js';

export default {
  name: Events.GuildUpdate,
  async execute(oldGuild, newGuild) {
    try {
      const doc = await getGuildConfig(newGuild.id).catch(() => null);
      const channelId = doc?.features?.logs?.config?.channels?.server;
      if (!channelId) return;
      const channel = newGuild.channels.cache.get(channelId);
      if (!channel?.isTextBased?.()) return;

      const changes = [];
      if (oldGuild.name !== newGuild.name) changes.push(`Name: \`${oldGuild.name}\` → \`${newGuild.name}\``);
      if (oldGuild.icon !== newGuild.icon) changes.push('Icon changed');
      if (oldGuild.vanityURLCode !== newGuild.vanityURLCode) changes.push(`Vanity: \`${oldGuild.vanityURLCode}\` → \`${newGuild.vanityURLCode}\``);
      if (changes.length === 0) return;

      await channel.send({
        embeds: [{
          color: 0xF59E0B,
          title: 'Server Updated',
          description: changes.join('\n'),
          timestamp: new Date().toISOString(),
        }],
      }).catch(() => {});
    } catch (err) {
      logger.warn({ err, guildId: newGuild.id }, 'guildUpdate log failed');
    }
  },
};