/**
 * Nexus — auto_responder_feature.js
 *
 * Keyword-triggered auto-replies. Multiple responders per guild, each with
 * type (contains/exact/starts/regex), channel + role filters, and a payload.
 */

import { getGuildConfig } from '../global_addons/config_manager.js';
import { sendPayload } from '../global_addons/message_sender.js';
import { logger } from '../global_addons/error_logger.js';

function matches(responder, content) {
  const trigger = responder.trigger ?? '';
  if (!trigger) return false;
  const test = responder.caseSensitive ? content : content.toLowerCase();
  const target = responder.caseSensitive ? trigger : trigger.toLowerCase();

  switch (responder.type) {
    case 'exact': return test === target;
    case 'starts': return test.startsWith(target);
    case 'regex': {
      try {
        return new RegExp(trigger, responder.caseSensitive ? '' : 'i').test(content);
      } catch {
        return false;
      }
    }
    case 'contains':
    default:
      return test.includes(target);
  }
}

export async function handleMessage(message) {
  if (!message.guild || message.author.bot) return;
  const doc = await getGuildConfig(message.guild.id).catch(() => null);
  if (!doc) return;

  const feature = doc.features?.auto_responders;
  if (!feature?.enabled) return;
  const responders = feature.config?.responders ?? [];
  if (responders.length === 0) return;

  const channelId = message.channel.id;

  for (const r of responders) {
    if (r.ignoreBots && message.author.bot) continue;
    if (r.allowedChannels?.length && !r.allowedChannels.includes(channelId)) continue;
    if (r.deniedChannels?.length && r.deniedChannels.includes(channelId)) continue;

    if (r.allowedRoles?.length) {
      const member = message.member;
      if (!member || !r.allowedRoles.some((id) => member.roles.cache.has(id))) continue;
    }
    if (r.deniedRoles?.length) {
      const member = message.member;
      if (member && r.deniedRoles.some((id) => member.roles.cache.has(id))) continue;
    }

    if (!matches(r, message.content ?? '')) continue;

    const ctx = {
      user: message.author,
      member: message.member,
      guild: message.guild,
      channel: message.channel,
      trigger: r.trigger,
      keyword: r.trigger,
      messageContent: message.content,
      botName: message.client.user?.username,
    };

    try {
      const { payload } = (await import('../global_addons/embed_renderer.js')).renderMessage(
        r.reply, ctx, 'auto_responder',
      );
      const { buildDiscordPayload } = await import('../global_addons/embed_renderer.js');
      const body = buildDiscordPayload(payload);
      if (body.content || body.embeds?.length) await message.reply(body);
    } catch (error) {
      logger.error({ err: error, guildId: message.guild.id }, 'Auto-responder dispatch failed');
    }
    return; // one responder per message
  }
}