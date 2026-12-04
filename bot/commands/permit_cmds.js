/**
 * Nexus — permit_cmds.js
 */

import {
  SlashCommandBuilder, PermissionsBitField, EmbedBuilder, MessageFlags,
} from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import {
  addPermit, removePermit, listPermits,
} from '../features/permit_feature.js';

const ADMIN = [PermissionsBitField.Flags.Administrator];

const permit = defineCommand({
  data: new SlashCommandBuilder()
    .setName('permit')
    .setDescription('Manage trusted users, roles, and rescue keys')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
    .addSubcommand((s) =>
      s.setName('user').setDescription('Trust a user')
        .addUserOption((o) => o.setName('user').setDescription('User to trust').setRequired(true))
        .addStringOption((o) => o.setName('note').setDescription('Optional note for this permit').setMaxLength(200)),
    )
    .addSubcommand((s) =>
      s.setName('role').setDescription('Trust a role')
        .addRoleOption((o) => o.setName('role').setDescription('Role to trust').setRequired(true))
        .addStringOption((o) => o.setName('note').setDescription('Optional note for this permit').setMaxLength(200)),
    )
    .addSubcommand((s) =>
      s.setName('rescue-key').setDescription('Add a rescue key phrase')
        .addStringOption((o) => o.setName('key').setDescription('Secret phrase').setRequired(true).setMaxLength(80)),
    )
    .addSubcommand((s) =>
      s.setName('remove').setDescription('Remove a permit')
        .addStringOption((o) =>
          o.setName('kind').setDescription('Kind').setRequired(true).addChoices(
            { name: 'User', value: 'user' },
            { name: 'Role', value: 'role' },
            { name: 'Rescue key', value: 'rescue_key' },
          ),
        )
        .addStringOption((o) => o.setName('target').setDescription('User ID, role ID, or key').setRequired(true)),
    )
    .addSubcommand((s) => s.setName('list').setDescription('List all permits')),
  category: 'Administrator',
  permissions: ADMIN,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'user') {
      const user = interaction.options.getUser('user', true);
      await addPermit({
        guildId: interaction.guildId,
        kind: 'user',
        targetId: user.id,
        note: interaction.options.getString('note') ?? '',
        createdBy: interaction.user.id,
      });
      return interaction.reply({ content: `${user.tag} trusted.`, flags: MessageFlags.Ephemeral });
    }

    if (sub === 'role') {
      const role = interaction.options.getRole('role', true);
      await addPermit({
        guildId: interaction.guildId,
        kind: 'role',
        targetId: role.id,
        note: interaction.options.getString('note') ?? '',
        createdBy: interaction.user.id,
      });
      return interaction.reply({ content: `${role} trusted.`, flags: MessageFlags.Ephemeral });
    }

    if (sub === 'rescue-key') {
      const key = interaction.options.getString('key', true);
      await addPermit({
        guildId: interaction.guildId,
        kind: 'rescue_key',
        targetId: key,
        note: 'rescue key',
        createdBy: interaction.user.id,
      });
      return interaction.reply({ content: 'Rescue key stored (do not share publicly).', flags: MessageFlags.Ephemeral });
    }

    if (sub === 'remove') {
      const kind = interaction.options.getString('kind', true);
      const target = interaction.options.getString('target', true);
      const n = await removePermit({ guildId: interaction.guildId, kind, targetId: target });
      return interaction.reply({ content: n ? 'Permit removed.' : 'No matching permit.', flags: MessageFlags.Ephemeral });
    }

    if (sub === 'list') {
      const rows = await listPermits(interaction.guildId);
      if (!rows.length) return interaction.reply({ content: 'No permits.', flags: MessageFlags.Ephemeral });
      const embed = new EmbedBuilder()
        .setTitle('Permits')
        .setColor('#8B5CF6')
        .setDescription(
          rows.map((r) => `**${r.kind}** — \`${r.targetId}\`${r.note ? ` — ${r.note}` : ''}`).join('\n').slice(0, 4000),
        );
      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
  },
});

export default [permit];