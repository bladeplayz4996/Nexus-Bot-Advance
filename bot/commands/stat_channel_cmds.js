/**
 * Nexus — stat_channel_cmds.js
 *
 * /statschannel create | list | delete
 */

import { SlashCommandBuilder, EmbedBuilder, PermissionsBitField, MessageFlags } from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import {
  createStatChannel, listStatChannels,
} from '../features/stat_channels_feature.js';
import { StatChannel } from '../../data/schemas/models/StatChannel.js';

const TYPES = [
  { name: 'Members', value: 'members' },
  { name: 'Online', value: 'online' },
  { name: 'Boosts', value: 'boosts' },
  { name: 'Bots', value: 'bots' },
  { name: 'Roles', value: 'roles' },
];

const builder = new SlashCommandBuilder()
  .setName('statschannel')
  .setDescription('Manage live statistic counter channels')
  .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageChannels)
  .addSubcommand((s) =>
    s
      .setName('create')
      .setDescription('Create a counter channel')
      .addStringOption((o) => o.setName('type').setDescription('Counter type').setRequired(true).addChoices(...TYPES))
      .addStringOption((o) =>
        o.setName('label')
          .setDescription('Display text — must include {count}. Example: "Members: {count}"')
          .setRequired(false)
          .setMaxLength(90),
      ),
  )
  .addSubcommand((s) => s.setName('list').setDescription('List configured stat channels'))
  .addSubcommand((s) =>
    s.setName('delete')
      .setDescription('Delete a stat channel')
      .addStringOption((o) => o.setName('channel_id').setDescription('The counter channel ID').setRequired(true).setAutocomplete(true)),
  );

const statCmd = defineCommand({
  data: builder,
  category: 'Administrator',
  permissions: [PermissionsBitField.Flags.ManageChannels],
  cooldownMs: 3_000,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'create') {
      const type = interaction.options.getString('type', true);
      const label = interaction.options.getString('label') ?? null;
      try {
        const doc = await createStatChannel({
          guild: interaction.guild,
          type,
          label: label ?? `${type.charAt(0).toUpperCase() + type.slice(1)}: {count}`,
          createdBy: interaction.user.id,
        });
        return interaction.reply({
          content: `✅ Created counter channel <#${doc.channelId}> (${type}). Updates every ~10 min.`,
          flags: MessageFlags.Ephemeral,
        });
      } catch (err) {
        return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
      }
    }

    if (sub === 'list') {
      const rows = await listStatChannels(interaction.guildId);
      if (!rows.length) return interaction.reply({ content: 'No stat channels configured.', flags: MessageFlags.Ephemeral });
      const embed = new EmbedBuilder()
        .setTitle(`Stat Channels (${rows.length})`)
        .setColor('#8B5CF6')
        .setDescription(
          rows.map((r) => `**${r.type}** — <#${r.channelId}> — current: ${r.lastValue ?? '—'}${r.enabled ? '' : ' _(disabled)_'}`).join('\n').slice(0, 4000),
        );
      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    if (sub === 'delete') {
      const channelId = interaction.options.getString('channel_id', true);
      const doc = await StatChannel.findOneAndDelete({ guildId: interaction.guildId, channelId });
      if (!doc) return interaction.reply({ content: 'No stat channel with that ID.', flags: MessageFlags.Ephemeral });

      const channel = interaction.guild.channels.cache.get(channelId);
      if (channel) await channel.delete('Stat channel removed').catch(() => {});
      return interaction.reply({ content: '✅ Removed.', flags: MessageFlags.Ephemeral });
    }
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'channel_id') return interaction.respond([]);
    const q = String(focused.value ?? '').toLowerCase();
    const rows = await listStatChannels(interaction.guildId).catch(() => []);
    await interaction.respond(
      rows
        .filter((r) => r.channelId.includes(q) || r.type.includes(q))
        .slice(0, 25)
        .map((r) => ({ name: `${r.type} — ${r.channelId}`, value: r.channelId })),
    );
  },
});

export default [statCmd];