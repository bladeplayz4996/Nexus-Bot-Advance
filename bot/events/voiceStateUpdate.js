import { Events } from 'discord.js';
import { handleVoiceState } from '../features/temp_voice_feature.js';
import { logVoiceState } from '../features/logs_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.VoiceStateUpdate,
  async execute(oldState, newState) {
    const results = await Promise.allSettled([
      handleVoiceState(oldState, newState),
      logVoiceState(oldState, newState),
    ]);
    for (const r of results) {
      if (r.status === 'rejected') {
        logError(r.reason, {
          action: 'events.voiceStateUpdate',
          guildId: newState.guild?.id ?? oldState.guild?.id,
        });
      }
    }
  },
};