/**
 * Nexus — reaction_role_cmds.js
 *
 * /reactionrole with add / remove / list subcommands.
 */

import { SlashCommandBuilder, PermissionsBitField, MessageFlags, EmbedBuilder } from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import { createPanel, deletePanel, listPanels } from '../features/reaction_role_feature.js';

const OPTION_KINDS = ['button', 'dropdown'];

const builder = new SlashCommandBuilder()
  .setName('reactionrole')
  .setDescription('🎭 Manage reaction role panels')
  .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
  .addSubcommand((s) =>
    s
      .setName('add')
      .setDescription('⬆️ Create a reaction role panel')
      .addChannelOption((o) => o.setName('channel').setDescription('Channel to post the panel').setRequired(true))
      .addStringOption((o) => o.setName('name').setDescription('Panel name').setRequired(true).setMaxLength(80))
      .addRoleOption((o) => o.setName('role1').setDescription('Role 1').setRequired(true))
      .addRoleOption((o) => o.setName('role2').setDescription('Role 2'))
      .addRoleOption((o) => o.setName('role3').setDescription('Role 3'))
      .addRoleOption((o) => o.setName('role4').setDescription('Role 4'))
      .addRoleOption((o) => o.setName('role5').setDescription('Role 5'))
      .addStringOption((o) =>
        o.setName('mode').setDescription('Selection mode').setRequired(false).addChoices(
          { name: 'Multiple (buttons)', value: 'multi' },
          { name: 'Single (buttons)', value: 'single' },
          { name: 'Dropdown (single or multi select)', value: 'dropdown' },
        ),
      ),
  )
  .addSubcommand((s) => s.setName('list').setDescription('🧮 List panels'))
  .addSubcommand((s) =>
    s.setName('remove').setDescription('Delete a panel by ID')
      .addStringOption((o) => o.setName('panel_id').setDescription('Panel ID').setRequired(true).setAutocomplete(true)),
  );

const rr = defineCommand({
  data: builder,
  category: 'Roles',
  permissions: [PermissionsBitField.Flags.ManageGuild],
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'add') {
      const channel = interaction.options.getChannel('channel', true);
      const name = interaction.options.getString('name', true);
      const mode = interaction.options.getString('mode') ?? 'multi';

      const options = [];
      for (let i = 1; i <= 5; i++) {
        const role = interaction.options.getRole(`role${i}`);
        if (!role) continue;
        options.push({ roleId: role.id, label: role.name, emoji: null, description: '' });
      }
      try {
        const panel = await createPanel({
          guild: interaction.guild,
          channel,
          name,
          mode,
          options,
          createdBy: interaction.user.id,
        });
        await interaction.reply({
          content: `Panel created in ${channel}: \`${panel._id}\` (${mode}).`,
          flags: MessageFlags.Ephemeral,
        });
      } catch (err) {
        await interaction.reply({ content: `Failed: ${err.message}`, flags: MessageFlags.Ephemeral });
      }
      return;
    }

    if (sub === 'list') {
      const panels = await listPanels(interaction.guildId);
      if (panels.length === 0) {
        return interaction.reply({ content: 'No panels.', flags: MessageFlags.Ephemeral });
      }
      const embed = new EmbedBuilder()
        .setTitle('Reaction Role Panels')
        .setColor('#8B5CF6')
        .setDescription(
          panels.map((p) => `**${p.name}** — \`${p._id}\` — ${p.mode} — <#${p.channelId}>`).join('\n').slice(0, 4000),
        );
      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    if (sub === 'remove') {
      const id = interaction.options.getString('panel_id', true);
      await deletePanel(id);
      return interaction.reply({ content: 'Panel removed.', flags: MessageFlags.Ephemeral });
    }
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'panel_id') return interaction.respond([]);
    const q = String(focused.value ?? '').toLowerCase();
    const panels = await listPanels(interaction.guildId).catch(() => []);
    await interaction.respond(
      panels.filter((p) => p.name.toLowerCase().includes(q) || p._id.includes(q)).slice(0, 25).map((p) => ({ name: p.name, value: p._id })),
    );
  },
});

export default [rr];