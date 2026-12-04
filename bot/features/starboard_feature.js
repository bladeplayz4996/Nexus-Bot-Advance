/**
 * Nexus — starboard_feature.js
 *
 * Classic starboard: react with the configured emoji on a message; at
 * threshold, Nexus reposts it to the starboard channel. Edits/deletes
 * propagate. Deleting the starboard message removes the entry.
 */

import { EmbedBuilder } from 'discord.js';
import { StarboardEntry } from '../../data/schemas/models/StarboardEntry.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { parseString } from '../global_addons/variable_parser.js';
import { logger } from '../global_addons/error_logger.js';

async function getConfig(guildId) {
  const doc = await getGuildConfig(guildId).catch(() => null);
  const cfg = doc?.features?.starboard;
  if (!cfg?.enabled) return null;
  return {
    channelId: cfg.config?.channelId,
    emoji: cfg.config?.emoji ?? '⭐',
    threshold: cfg.config?.threshold ?? 3,
  };
}

function buildEmbed(message, stars) {
  const embed = new EmbedBuilder()
    .setColor('#F5A623')
    .setAuthor({
      name: message.author.username,
      iconURL: message.author.displayAvatarURL({ size: 128 }),
    })
    .addFields({
      name: 'Source',
      value: `[Jump to message](${message.url})`,
    })
    .setFooter({ text: `${stars} ${stars === 1 ? 'star' : 'stars'}` })
    .setTimestamp(message.createdAt);

  if (message.content) embed.setDescription(message.content.slice(0, 4000));
  const img = message.attachments.first();
  if (img) embed.setImage(img.url);
  return embed;
}

export async function handleReactionAdd(reaction, user) {
  if (user.bot) return;
  if (!reaction.message.guild) return;
  await reaction.message.fetch().catch(() => {});

  const cfg = await getConfig(reaction.message.guild.id);
  if (!cfg || !cfg.channelId) return;
  if (reaction.message.channel.id === cfg.channelId) return;

  const emoji = reaction.emoji.name;
  if (emoji !== cfg.emoji) return;

  const guildId = reaction.message.guild.id;
  const existing = await StarboardEntry.findOne({
    guildId,
    sourceMessageId: reaction.message.id,
  });

  const count = reaction.count ?? 1;
  if (!existing && count < cfg.threshold) return;

  const sbChannel = reaction.message.guild.channels.cache.get(cfg.channelId);
  if (!sbChannel?.isTextBased?.()) return;

  if (!existing) {
    const sent = await sbChannel.send({
      content: `<#${reaction.message.channel.id}>`,
      embeds: [buildEmbed(reaction.message, count)],
    }).catch(() => null);
    if (!sent) return;
    await StarboardEntry.create({
      guildId,
      sourceChannelId: reaction.message.channel.id,
      sourceMessageId: reaction.message.id,
      starboardChannelId: cfg.channelId,
      starboardMessageId: sent.id,
      authorId: reaction.message.author.id,
      stars: count,
      reactedBy: [user.id],
    });
    return;
  }

  const reacted = new Set(existing.reactedBy);
  reacted.add(user.id);
  existing.reactedBy = [...reacted];
  existing.stars = count;
  await existing.save();

  const sbMsg = await sbChannel.messages.fetch(existing.starboardMessageId).catch(() => null);
  if (sbMsg) {
    await sbMsg.edit({ embeds: [buildEmbed(reaction.message, count)] }).catch(() => {});
  }
}

export async function handleReactionRemove(reaction, user) {
  if (user.bot) return;
  if (!reaction.message.guild) return;

  const cfg = await getConfig(reaction.message.guild.id);
  if (!cfg) return;

  const entry = await StarboardEntry.findOne({
    guildId: reaction.message.guild.id,
    sourceMessageId: reaction.message.id,
  });
  if (!entry) return;

  const remaining = Math.max(0, (reaction.count ?? 0));
  const sbChannel = reaction.message.guild.channels.cache.get(entry.starboardChannelId);
  if (!sbChannel?.isTextBased?.()) return;

  if (remaining < cfg.threshold) {
    const msg = await sbChannel.messages.fetch(entry.starboardMessageId).catch(() => null);
    if (msg) await msg.delete().catch(() => {});
    await StarboardEntry.deleteOne({ _id: entry._id }).catch(() => {});
    return;
  }

  entry.stars = remaining;
  entry.reactedBy = entry.reactedBy.filter((id) => id !== user.id);
  await entry.save();

  const sbMsg = await sbChannel.messages.fetch(entry.starboardMessageId).catch(() => null);
  if (sbMsg) {
    await sbMsg.edit({ embeds: [buildEmbed(reaction.message, remaining)] }).catch(() => {});
  }
}

export async function handleSourceDeleted(message) {
  const entry = await StarboardEntry.findOne({
    guildId: message.guild?.id,
    sourceMessageId: message.id,
  });
  if (!entry) return;
  const sbChannel = message.guild.channels.cache.get(entry.starboardChannelId);
  if (sbChannel?.isTextBased?.()) {
    const msg = await sbChannel.messages.fetch(entry.starboardMessageId).catch(() => null);
    if (msg) await msg.delete().catch(() => {});
  }
  await StarboardEntry.deleteOne({ _id: entry._id }).catch(() => {});
}