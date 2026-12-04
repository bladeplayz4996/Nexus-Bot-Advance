/**
 * Nexus — custom_command_cmds.js
 *
 * Administrator commands for managing custom prefix commands.
 */

import {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionsBitField,
  MessageFlags,
} from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import {
  createOrUpdateCommand,
  deleteCommand,
  getCommand,
  listCommands,
  toggleCommand,
} from '../features/custom_command_feature.js';
import { getGuildConfig } from '../global_addons/config_manager.js';

const builder = new SlashCommandBuilder()
  .setName('customcmd')
  .setDescription('🔏 Manage custom prefix commands')
  .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
  .addSubcommand((sub) =>
    sub
      .setName('add')
      .setDescription('➕ Create or update a custom command')
      .addStringOption((o) =>
        o.setName('name').setDescription('Trigger name (without the prefix)').setRequired(true).setMaxLength(32),
      )
      .addStringOption((o) =>
        o
          .setName('response')
          .setDescription('Text reply (supports Discord markdown and {variables})')
          .setRequired(true)
          .setMaxLength(2000),
      )
      .addStringOption((o) =>
        o.setName('description').setDescription('Short description').setRequired(false).setMaxLength(200),
      )
      .addIntegerOption((o) =>
        o
          .setName('cooldown')
          .setDescription('Cooldown in seconds')
          .setRequired(false)
          .setMinValue(0)
          .setMaxValue(3600),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName('remove')
      .setDescription('📛 Delete a custom command')
      .addStringOption((o) =>
        o.setName('name').setDescription('Command name').setRequired(true).setAutocomplete(true),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName('show')
      .setDescription('🔭 View a custom command')
      .addStringOption((o) =>
        o.setName('name').setDescription('Command name').setRequired(true).setAutocomplete(true),
      ),
  )
  .addSubcommand((sub) => sub.setName('list').setDescription('📒 List all custom commands'))
  .addSubcommand((sub) =>
    sub
      .setName('toggle')
      .setDescription('Enable or disable a custom command')
      .addStringOption((o) =>
        o.setName('name').setDescription('Command name').setRequired(true).setAutocomplete(true),
      ),
  );

const customCmdCmd = defineCommand({
  data: builder,
  category: 'Administrator',
  description: '🔏 Create, edit, and manage custom prefix commands.',
  permissions: [PermissionsBitField.Flags.ManageGuild],
  cooldownMs: 2_000,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'add') {
      const name = interaction.options.getString('name', true);
      const response = interaction.options.getString('response', true);
      const description = interaction.options.getString('description') ?? '';
      const cooldownSec = interaction.options.getInteger('cooldown') ?? 3;

      const payload = { content: response, embeds: [] };

      try {
        const cmd = await createOrUpdateCommand({
          guildId: interaction.guildId,
          name,
          payload,
          description,
          createdBy: interaction.user.id,
          cooldownMs: cooldownSec * 1000,
        });

        const doc = await getGuildConfig(interaction.guildId).catch(() => null);
        const prefix = doc?.features?.custom_commands?.config?.prefix ?? doc?.prefix ?? '!';

        await interaction.reply({
          content: `Custom command **${cmd.name}** saved. Trigger: \`${prefix}${cmd.name}\``,
          flags: MessageFlags.Ephemeral,
        });
      } catch (err) {
        await interaction.reply({ content: `Failed: ${err.message}`, flags: MessageFlags.Ephemeral });
      }
      return;
    }

    if (sub === 'remove') {
      const name = interaction.options.getString('name', true);
      const result = await deleteCommand(interaction.guildId, name);
      await interaction.reply({
        content: result.deletedCount ? `Deleted **${name}**.` : `No command named **${name}**.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'show') {
      const name = interaction.options.getString('name', true);
      const cmd = await getCommand(interaction.guildId, name);
      if (!cmd) {
        return interaction.reply({ content: `No command named **${name}**.`, flags: MessageFlags.Ephemeral });
      }
      const embed = new EmbedBuilder()
        .setTitle(`Custom: ${cmd.name}`)
        .setDescription(cmd.description || '_(no description)_')
        .setColor(cmd.enabled ? '#22C55E' : '#EF4444')
        .addFields(
          { name: 'Enabled', value: cmd.enabled ? 'Yes' : 'No', inline: true },
          { name: 'Cooldown', value: `${Math.round((cmd.cooldownMs ?? 0) / 1000)}s`, inline: true },
          { name: 'Uses', value: String(cmd.uses ?? 0), inline: true },
          {
            name: 'Content',
            value: (cmd.payload?.content ?? '_(empty)_').slice(0, 1024),
          },
        );
      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    if (sub === 'list') {
      const cmds = await listCommands(interaction.guildId);
      if (cmds.length === 0) {
        return interaction.reply({
          content: 'No custom commands yet. Use `/customcmd add` to create one.',
          flags: MessageFlags.Ephemeral,
        });
      }
      const lines = cmds
        .map((c) => `${c.enabled ? '✅' : '❌'} **${c.name}** — ${c.description || '_(no description)_'}`)
        .join('\n')
        .slice(0, 4000);

      const embed = new EmbedBuilder()
        .setTitle(`Custom Commands (${cmds.length})`)
        .setDescription(lines)
        .setColor('#8B5CF6');
      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    if (sub === 'toggle') {
      const name = interaction.options.getString('name', true);
      const cmd = await toggleCommand(interaction.guildId, name);
      if (!cmd) {
        return interaction.reply({ content: `No command named **${name}**.`, flags: MessageFlags.Ephemeral });
      }
      return interaction.reply({
        content: `**${cmd.name}** is now **${cmd.enabled ? 'enabled' : 'disabled'}**.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'name') return interaction.respond([]);
    const q = String(focused.value ?? '').toLowerCase();
    const cmds = await listCommands(interaction.guildId).catch(() => []);
    const choices = cmds
      .filter((c) => c.name.includes(q))
      .slice(0, 25)
      .map((c) => ({ name: c.name, value: c.name }));
    await interaction.respond(choices);
  },
});

export default [customCmdCmd];