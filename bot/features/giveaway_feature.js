/**
 * Nexus — giveaway_feature.js
 *
 * Reaction-button giveaways. CRUD via slash commands in STEP 07; entry via
 * buttons here; ends via the feature scheduler or `endGiveaway`.
 */

import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';
import { Giveaway } from '../../data/schemas/models/Giveaway.js';
import { renderMessage, buildDiscordPayload } from '../global_addons/embed_renderer.js';
import { logger, logError } from '../global_addons/error_logger.js';

// ────────────────────────────────────────────────────────────
// Create / End
// ────────────────────────────────────────────────────────────

export async function createGiveaway({ guild, channel, hostId, prize, durationMs, winnerCount, requirements = {}, message: payloadOverride }) {
  const endsAt = new Date(Date.now() + durationMs);

  const defaultPayload = {
    content: '',
    embeds: [
      {
        title: '🎉 {prize}',
        description: 'Ends {ends_at}\nWinners: {winners}\nHosted by <@' + hostId + '>',
        color: '#8B5CF6',
        fields: [],
        footer: { text: 'Click the button to enter', icon_url: '' },
        timestamp: false,
        author: { name: '', url: '', icon_url: '' },
        thumbnail: { url: '' },
        image: { url: '' },
      },
    ],
  };

  const basePayload = payloadOverride ?? defaultPayload;
  const ctx = {
    guild,
    user: guild.client.users.cache.get(hostId),
    prize,
    winners: '1',
    winnersFormatted: String(winnerCount),
    endsAtFormatted: `<t:${Math.floor(endsAt.getTime() / 1000)}:R>`,
    botName: guild.client.user?.username,
  };

  const { payload, validation } = renderMessage(basePayload, ctx, 'giveaway');
  if (!validation.valid) {
    logError(new Error('Giveaway payload invalid'), { action: 'giveaway.create', guildId: guild.id, errors: validation.errors });
    throw new Error('Giveaway payload failed validation');
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('giveaway:enter:pending')
      .setLabel('Enter Giveaway')
      .setStyle(ButtonStyle.Primary)
      .setEmoji('🎉'),
  );

  const body = buildDiscordPayload(payload);
  body.components = [row];

  const sent = await channel.send(body);

  const doc = await Giveaway.create({
    guildId: guild.id,
    channelId: channel.id,
    messageId: sent.id,
    prize,
    winnerCount,
    hostId,
    endsAt,
    requirements,
    status: 'active',
  });

  // Rewrite button customId with real giveawayId
  await sent.edit({
    components: [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`giveaway:enter:${doc._id}`)
          .setLabel('Enter Giveaway')
          .setStyle(ButtonStyle.Primary)
          .setEmoji('🎉'),
      ),
    ],
  }).catch(() => {});

  return doc;
}

function pickWinners(userIds, count) {
  const pool = [...userIds];
  const winners = [];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    winners.push(pool.splice(idx, 1)[0]);
  }
  return winners;
}

export async function endGiveaway(giveaway, { cancelled = false, client } = {}) {
  if (!giveaway || giveaway.status !== 'active') return;

  const winners = cancelled ? [] : pickWinners(giveaway.entries ?? [], giveaway.winnerCount);

  giveaway.status = cancelled ? 'cancelled' : 'ended';
  giveaway.winners = winners;
  giveaway.endedAt = new Date();
  await giveaway.save();

  const discordClient = client ?? giveaway.constructor?.client;
  const channel = await discordClient?.channels?.fetch(giveaway.channelId).catch(() => null);
  const message = channel ? await channel.messages.fetch(giveaway.messageId).catch(() => null) : null;
  if (!message) return;

  const originalEmbed = message.embeds[0];
  const summary = cancelled
    ? '❌ Giveaway cancelled.'
    : winners.length
    ? `🏆 Winners: ${winners.map((id) => `<@${id}>`).join(', ')}`
    : '😔 No valid entries.';

  const updated = EmbedBuilder.from(originalEmbed ?? new EmbedBuilder()).setFooter({ text: summary });

  await message.edit({ embeds: [updated], components: [] }).catch(() => {});
  if (!cancelled && winners.length > 0) {
    await channel.send(`Congratulations ${winners.map((id) => `<@${id}>`).join(', ')}! You won **${giveaway.prize}**.`).catch(() => {});
  }
}

// ────────────────────────────────────────────────────────────
// Button handling
// ────────────────────────────────────────────────────────────

export async function handleButton(interaction, parts) {
  // customId format: giveaway:enter:<giveawayId> | giveaway:leave:<giveawayId>
  const [action, giveawayId] = parts;
  if (!['enter', 'leave'].includes(action) || !giveawayId) return false;

  const giveaway = await Giveaway.findById(giveawayId).catch(() => null);
  if (!giveaway || giveaway.status !== 'active') {
    await interaction.reply({ content: 'This giveaway has ended.', ephemeral: true });
    return true;
  }

  if (giveaway.requirements?.roles?.length) {
    const member = interaction.member;
    const hasAny = giveaway.requirements.roles.some((id) => member.roles.cache.has(id));
    if (!hasAny) {
      await interaction.reply({ content: 'You do not meet the role requirement.', ephemeral: true });
      return true;
    }
  }

  const uid = interaction.user.id;
  const already = giveaway.entries.includes(uid);

  if (action === 'enter') {
    if (already) {
      await interaction.reply({ content: 'You are already entered.', ephemeral: true });
      return true;
    }
    giveaway.entries.push(uid);
    await giveaway.save();
    await interaction.reply({ content: 'You have entered the giveaway! 🎉', ephemeral: true });
    return true;
  }

  if (action === 'leave') {
    if (!already) {
      await interaction.reply({ content: 'You are not entered.', ephemeral: true });
      return true;
    }
    giveaway.entries = giveaway.entries.filter((id) => id !== uid);
    await giveaway.save();
    await interaction.reply({ content: 'You have left the giveaway.', ephemeral: true });
    return true;
  }

  return false;
}