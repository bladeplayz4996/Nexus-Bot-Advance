/**
 * Nexus — message_sender.js
 *
 * One place to render a UI-shape payload against a variable context and
 * send it to a channel. Every messaging feature goes through this.
 */

import { AttachmentBuilder } from 'discord.js';
import { renderMessage } from './embed_renderer.js';
import { logError } from './error_logger.js';

/**
 * @param {import('discord.js').TextChannel} channel
 * @param {object} payloadInput - UI-shape { content, embeds }
 * @param {object} ctx - variable context
 * @param {string|string[]|undefined} scope
 * @param {{ files?: import('discord.js').AttachmentBuilder[], reply?: import('discord.js').Message }} options
 * @returns {Promise<import('discord.js').Message|null>}
 */
export async function sendPayload(channel, payloadInput, ctx, scope, options = {}) {
  if (!channel) return null;
  const { payload, validation } = renderMessage(payloadInput ?? {}, ctx, scope);
  if (!validation.valid) {
    logError(new Error('Invalid message payload'), {
      action: 'messaging.sendPayload',
      guildId: channel.guild?.id,
      errors: validation.errors,
    });
    return null;
  }
  if (!payload.content && (!payload.embeds || payload.embeds.length === 0)) return null;

  const { buildDiscordPayload } = await import('./embed_renderer.js');
  const body = buildDiscordPayload(payload);
  if (options.files?.length) body.files = options.files;
  if (options.reply) {
    await options.reply.reply(body).catch(() => null);
    return null;
  }
  return channel.send(body).catch((err) => {
    logError(err, { action: 'messaging.sendPayload', guildId: channel.guild?.id });
    return null;
  });
}

export { AttachmentBuilder };