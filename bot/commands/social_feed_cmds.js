/**
 * Nexus — social_feed_cmds.js
 *
 * /socialfeed add | remove | list | toggle
 */

import { SlashCommandBuilder, EmbedBuilder, PermissionsBitField, MessageFlags } from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import {
  createFeed, listFeeds, removeFeed, toggleFeed,
} from '../features/social_feeds_feature.js';

const PLATFORMS = [
  { name: 'YouTube', value: 'youtube' },
  { name: 'Twitch', value: 'twitch' },
  { name: 'RSS', value: 'rss' },
];

const builder = new SlashCommandBuilder()
  .setName('socialfeed')
  .setDescription('Manage social feed notifications')
  .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
  .addSubcommand((s) =>
    s
      .setName('add')
      .setDescription('Add a feed')
      .addStringOption((o) => o.setName('platform').setDescription('Platform').setRequired(true).addChoices(...PLATFORMS))
      .addStringOption((o) => o.setName('source').setDescription('YouTube channel ID, Twitch login, or RSS URL').setRequired(true).setMaxLength(300))
      .addChannelOption((o) => o.setName('channel').setDescription('Channel to post in').setRequired(true)),
  )
  .addSubcommand((s) => s.setName('list').setDescription('List configured feeds'))
  .addSubcommand((s) =>
    s.setName('remove').setDescription('Remove a feed')
      .addStringOption((o) => o.setName('feed_id').setDescription('Feed ID').setRequired(true).setAutocomplete(true)),
  )
  .addSubcommand((s) =>
    s.setName('toggle').setDescription('Enable or disable a feed')
      .addStringOption((o) => o.setName('feed_id').setDescription('Feed ID').setRequired(true).setAutocomplete(true)),
  );

const socialFeed = defineCommand({
  data: builder,
  category: 'Administrator',
  permissions: [PermissionsBitField.Flags.ManageGuild],
  cooldownMs: 2_000,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'add') {
      const platform = interaction.options.getString('platform', true);
      const source = interaction.options.getString('source', true);
      const channel = interaction.options.getChannel('channel', true);

      try {
        const feed = await createFeed({
          guildId: interaction.guildId,
          platform,
          source,
          channelId: channel.id,
          createdBy: interaction.user.id,
        });
        return interaction.reply({
          content: `✅ Added **${platform}** feed — posts to ${channel}. ID: \`${feed._id}\`.`,
          flags: MessageFlags.Ephemeral,
        });
      } catch (err) {
        return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
      }
    }

    if (sub === 'list') {
      const feeds = await listFeeds(interaction.guildId);
      if (!feeds.length) return interaction.reply({ content: 'No feeds configured.', flags: MessageFlags.Ephemeral });

      const embed = new EmbedBuilder()
        .setTitle(`Social Feeds (${feeds.length})`)
        .setColor('#8B5CF6')
        .setDescription(
          feeds.map((f) => {
            const live = f.platform === 'twitch' ? (f.isLive ? ' 🔴 LIVE' : '') : '';
            return `${f.enabled ? '✅' : '❌'} **${f.platform}** — ${f.sourceName || f.sourceId}${live}\n> <#${f.channelId}> · \`${f._id}\`${f.lastError ? `\n> ⚠️ ${f.lastError.slice(0, 100)}` : ''}`;
          }).join('\n\n').slice(0, 4000),
        );
      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    if (sub === 'remove') {
      const feedId = interaction.options.getString('feed_id', true);
      const res = await removeFeed(interaction.guildId, feedId);
      return interaction.reply({
        content: res.deletedCount ? 'Feed removed.' : 'Feed not found.',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'toggle') {
      const feedId = interaction.options.getString('feed_id', true);
      const feed = await toggleFeed(interaction.guildId, feedId);
      if (!feed) return interaction.reply({ content: 'Feed not found.', flags: MessageFlags.Ephemeral });
      return interaction.reply({
        content: `Feed **${feed.sourceName || feed.sourceId}** is now **${feed.enabled ? 'enabled' : 'disabled'}**.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'feed_id') return interaction.respond([]);
    const q = String(focused.value ?? '').toLowerCase();
    const feeds = await listFeeds(interaction.guildId).catch(() => []);
    await interaction.respond(
      feeds
        .filter((f) => f.sourceName?.toLowerCase().includes(q) || String(f._id).includes(q))
        .slice(0, 25)
        .map((f) => ({ name: `${f.platform} — ${f.sourceName || f.sourceId}`, value: String(f._id) })),
    );
  },
});

export default [socialFeed];