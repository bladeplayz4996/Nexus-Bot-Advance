import { Events } from 'discord.js';
import { handleAuditLogEntry } from '../features/security_anti_nuke_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.GuildAuditLogEntryCreate,
  async execute(entry, guild) {
    await handleAuditLogEntry(entry, guild).catch((err) =>
      logError(err, { action: 'events.guildAuditLogEntryCreate', guildId: guild?.id }),
    );
  },
};