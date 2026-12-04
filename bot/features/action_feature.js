/**
 * Nexus — action_feature.js
 *
 * General-purpose event→actions engine. Rules are stored under
 * features.actions.config.rules. Called from messaging events and
 * other features (welcome, member, message).
 *
 * Event names supported now: guildMemberAdd, guildMemberRemove, messageCreate.
 * Action types: sendMessage | reply | dm | addRole | removeRole | react | deleteMessage.
 */

import { getGuildConfig } from '../global_addons/config_manager.js';
import { renderMessage, buildDiscordPayload } from '../global_addons/embed_renderer.js';
import { logger } from '../global_addons/error_logger.js';

const MAX_ACTIONS_PER_RULE = 25;

function buildCtx(data = {}) {
  return {
    user: data.user,
    member: data.member,
    guild: data.guild,
    channel: data.channel,
    botName: data.guild?.client?.user?.username,
  };
}

function conditionMatches(conditions, data) {
  if (!conditions || typeof conditions !== 'object') return true;

  if (conditions.channelIds?.length) {
    const id = data.channel?.id;
    if (!id || !conditions.channelIds.includes(id)) return false;
  }
  if (conditions.roleIds?.length) {
    const member = data.member;
    if (!member || !conditions.roleIds.some((id) => member.roles.cache.has(id))) return false;
  }
  if (conditions.contentContains) {
    const c = (data.message?.content ?? '').toLowerCase();
    if (!c.includes(String(conditions.contentContains).toLowerCase())) return false;
  }
  if (conditions.contentMatches) {
    try {
      if (!new RegExp(conditions.contentMatches, 'i').test(data.message?.content ?? '')) return false;
    } catch {
      return false;
    }
  }
  if (conditions.ignoreBots === false && data.user?.bot) return false;
  return true;
}

async function runAction(action, ctx, data) {
  const payload = action.payload ? renderMessage(action.payload, ctx, 'auto_responder').payload : null;

  switch (action.type) {
    case 'sendMessage': {
      if (!action.channelId) return;
      const channel = data.guild?.channels?.cache?.get(action.channelId);
      if (!channel?.isTextBased?.()) return;
      await channel.send(buildDiscordPayload(payload ?? { content: '', embeds: [] }));
      return;
    }
    case 'reply': {
      if (!data.message) return;
      await data.message.reply(buildDiscordPayload(payload ?? { content: '', embeds: [] }));
      return;
    }
    case 'dm': {
      if (!data.user) return;
      await data.user.send(buildDiscordPayload(payload ?? { content: '', embeds: [] })).catch(() => {});
      return;
    }
    case 'addRole': {
      if (!data.member || !action.roleId) return;
      await data.member.roles.add(action.roleId).catch(() => {});
      return;
    }
    case 'removeRole': {
      if (!data.member || !action.roleId) return;
      await data.member.roles.remove(action.roleId).catch(() => {});
      return;
    }
    case 'react': {
      if (!data.message || !action.emoji) return;
      await data.message.react(action.emoji).catch(() => {});
      return;
    }
    case 'deleteMessage': {
      if (!data.message) return;
      await data.message.delete().catch(() => {});
      return;
    }
  }
}

export async function runRules(guild, event, data = {}) {
  if (!guild) return;
  const doc = await getGuildConfig(guild.id).catch(() => null);
  if (!doc) return;

  const feature = doc.features?.actions;
  if (!feature?.enabled) return;

  const rules = (feature.config?.rules ?? []).filter((r) => r.event === event);
  if (rules.length === 0) return;

  const enriched = { ...data, guild };
  const ctx = buildCtx(enriched);

  for (const rule of rules) {
    if (!conditionMatches(rule.conditions, enriched)) continue;

    for (const action of (rule.actions ?? []).slice(0, MAX_ACTIONS_PER_RULE)) {
      try {
        await runAction(action, ctx, enriched);
      } catch (error) {
        logger.warn({ err: error, guildId: guild.id, event }, 'Action failed');
      }
    }
  }
}

export async function handleMessage(message) {
  if (!message.guild || message.author.bot) return;
  await runRules(message.guild, 'messageCreate', {
    member: message.member,
    user: message.author,
    channel: message.channel,
    message,
  });
}