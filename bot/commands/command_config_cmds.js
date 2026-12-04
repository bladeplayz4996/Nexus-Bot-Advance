/**
 * Nexus — command_config_cmds.js
 *
 * Administrator commands for per-command settings:
 * enable, disable, cooldown, and info.
 */

import {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionsBitField,
  MessageFlags,
} from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import {
  getGuildConfig,
  updateCommandSettings,
} from '../global_addons/config_manager.js';

const builder = new SlashCommandBuilder()
  .setName('commands')
  .setDescription('🔐 Manage per-command settings')
  .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
  .addSubcommand((sub) =>
    sub
      .setName('enable')
      .setDescription('✔️ Enable a command on this server')
      .addStringOption((o) =>
        o.setName('name').setDescription('Command name').setRequired(true).setAutocomplete(true),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName('disable')
      .setDescription('⭕ Disable a command on this server')
      .addStringOption((o) =>
        o.setName('name').setDescription('Command name').setRequired(true).setAutocomplete(true),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName('cooldown')
      .setDescription('⏱️ Set a per-command cooldown')
      .addStringOption((o) =>
        o.setName('name').setDescription('Slash Command name').setRequired(true).setAutocomplete(true),
      )
      .addIntegerOption((o) =>
        o
          .setName('seconds')
          .setDescription('Cooldown in seconds (0 for disable)')
          .setRequired(true)
          .setMinValue(0)
          .setMaxValue(3600),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName('info')
      .setDescription('📖 Show the current settings for a command')
      .addStringOption((o) =>
        o.setName('name').setDescription('Command name').setRequired(true).setAutocomplete(true),
      ),
  );

const commandsCmd = defineCommand({
  data: builder,
  category: 'Administrator',
  description: '⚙️ Manage per-command settings on this server.',
  permissions: [PermissionsBitField.Flags.ManageGuild],
  cooldownMs: 2_000,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const name = interaction.options.getString('name', true).toLowerCase();
    const command = interaction.client.commands.get(name);

    if (!command) {
      return interaction.reply({
        content: `No command named **${name}**.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const doc = await getGuildConfig(interaction.guildId);
    const current = doc.commandSettings?.[name] ?? {};

    if (sub === 'enable' || sub === 'disable') {
      const enabled = sub === 'enable';
      await updateCommandSettings(interaction.guildId, name, { ...current, enabled });
      return interaction.reply({
        content: `**${name}** is now **${enabled ? 'enabled' : 'disabled'}**.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'cooldown') {
      const seconds = interaction.options.getInteger('seconds', true);
      await updateCommandSettings(interaction.guildId, name, { ...current, cooldown: seconds * 1000 });
      return interaction.reply({
        content: `**${name}** cooldown set to **${seconds}s**.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'info') {
      const embed = new EmbedBuilder()
        .setTitle(`Settings: /${name}`)
        .setColor('#8B5CF6')
        .addFields(
          { name: 'Enabled', value: current.enabled === false ? 'No' : 'Yes', inline: true },
          { name: 'Cooldown', value: `${Math.round((current.cooldown ?? 0) / 1000)}s`, inline: true },
          {
            name: 'Allowed roles',
            value: current.allowedRoles?.length
              ? current.allowedRoles.map((id) => `<@&${id}>`).join(', ')
              : 'None',
          },
          {
            name: 'Denied roles',
            value: current.deniedRoles?.length
              ? current.deniedRoles.map((id) => `<@&${id}>`).join(', ')
              : 'None',
          },
          {
            name: 'Allowed channels',
            value: current.allowedChannels?.length
              ? current.allowedChannels.map((id) => `<#${id}>`).join(', ')
              : 'None',
          },
          {
            name: 'Denied channels',
            value: current.deniedChannels?.length
              ? current.deniedChannels.map((id) => `<#${id}>`).join(', ')
              : 'None',
          },
        );
      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'name') return interaction.respond([]);
    const q = String(focused.value ?? '').toLowerCase();
    const choices = [...interaction.client.commands.keys()]
      .filter((n) => n.includes(q))
      .sort()
      .slice(0, 25)
      .map((n) => ({ name: n, value: n }));
    await interaction.respond(choices);
  },
});

export default [commandsCmd];