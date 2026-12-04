import { Events } from 'discord.js';
import { handleMessage as handleHoneypot } from '../features/honeypot_feature.js';
import { handleMessage as handleAfk } from '../features/afk_feature.js';
import { handleMessage as handleAutomod } from '../features/automod_feature.js';
import { checkPingRaid } from '../features/lockdown_feature.js';
import { handleMessage as handleTags } from '../features/tag_feature.js';
import { handleMessage as handleCustomCommands } from '../features/custom_command_feature.js';
import { handleMessage as handleResponders } from '../features/auto_responder_feature.js';
import { handleMessage as handleActions } from '../features/action_feature.js';
import { handleMessage as handleAutoThread } from '../features/auto_thread_feature.js';
import { handleMessage as handleSticky } from '../features/sticky_feature.js';
import { handleMessage as handleLeveling } from '../features/leveling_feature.js';
import { logError } from '../global_addons/error_logger.js';

const HANDLERS = [
  { name: 'honeypot', fn: handleHoneypot },
  { name: 'afk', fn: handleAfk },
  { name: 'automod', fn: handleAutomod },
  { name: 'pingRaid', fn: checkPingRaid },
  { name: 'tags', fn: handleTags },
  { name: 'customCommands', fn: handleCustomCommands },
  { name: 'responders', fn: handleResponders },
  { name: 'actions', fn: handleActions },
  { name: 'autoThread', fn: handleAutoThread },
  { name: 'sticky', fn: handleSticky },
  { name: 'leveling', fn: handleLeveling },
];

export default {
  name: Events.MessageCreate,
  async execute(message) {
    if (!message.guild || message.author.bot || message.system) return;

    const results = await Promise.allSettled(HANDLERS.map((h) => h.fn(message)));

    for (const [i, r] of results.entries()) {
      if (r.status === 'rejected') {
        logError(r.reason, {
          action: `events.messageCreate.${HANDLERS[i].name}`,
          guildId: message.guild.id,
          channelId: message.channel.id,
        });
      }
    }
  },
};