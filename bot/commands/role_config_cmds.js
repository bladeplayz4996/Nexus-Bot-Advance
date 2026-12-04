/**
 * Nexus — role_config_cmds.js
 *
 * /tagrole, /faction — configuration + member use.
 */

import { SlashCommandBuilder, PermissionsBitField, EmbedBuilder, MessageFlags } from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import { getGuildConfig, updateGuildConfig } from '../global_addons/config_manager.js';
import { setFaction, leaveFaction } from '../features/role_engagement_feature.js';
import { canManageRole } from '../global_addons/permission_guard.js';

const GUILD_ADMIN = [PermissionsBitField.Flags.ManageGuild];

// ────────────────────────────────────────────────────────────
// /tagrole
// ────────────────────────────────────────────────────────────

const tagrole = defineCommand({
  data: new SlashCommandBuilder()
    .setName('tagrole')
    .setDescription('🏷️ Grant a role to members whose custom status contains a tag')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
    .addSubcommand((s) =>
      s.setName('set').setDescription('🪝 Configure tag role')
        .addRoleOption((o) => o.setName('role').setDescription('Role to assign for this tag').setRequired(true))
        .addStringOption((o) => o.setName('tag').setDescription('Text that must appear in status').setRequired(true).setMaxLength(80)),
    )
    .addSubcommand((s) => s.setName('disable').setDescription('❌ Disable tag role')),
  category: 'Roles',
  permissions: GUILD_ADMIN,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    if (sub === 'set') {
      const role = interaction.options.getRole('role', true);
      const tag = interaction.options.getString('tag', true);
      if (!canManageRole(interaction.guild, interaction.guild.members.me, role)) {
        return interaction.reply({ content: 'Nexus cannot manage that role.', flags: MessageFlags.Ephemeral });
      }
      await updateGuildConfig(interaction.guildId, {
        'features.tag_role.enabled': true,
        'features.tag_role.config': { roleId: role.id, tag },
      });
      return interaction.reply({ content: `Tag role set: ${role} when status contains \`${tag}\`.`, flags: MessageFlags.Ephemeral });
    }
    await updateGuildConfig(interaction.guildId, { 'features.tag_role.enabled': false });
    return interaction.reply({ content: 'Tag role disabled.', flags: MessageFlags.Ephemeral });
  },
});

// ────────────────────────────────────────────────────────────
// /faction
// ────────────────────────────────────────────────────────────

const faction = defineCommand({
  data: new SlashCommandBuilder()
    .setName('faction')
    .setDescription('👥 Join, leave, or manage factions')
    .addSubcommand((s) =>
      s.setName('join').setDescription('🤝 Join a faction')
        .addStringOption((o) => o.setName('name').setDescription('Faction name').setRequired(true).setAutocomplete(true)),
    )
    .addSubcommand((s) => s.setName('leave').setDescription('👋🏽 Leave your current faction'))
    .addSubcommand((s) => s.setName('list').setDescription('📘 List factions'))
    .addSubcommand((s) =>
      s.setName('add').setDescription('🙌🏽 Add a faction')
        .addStringOption((o) => o.setName('name').setDescription('Faction name').setRequired(true).setMaxLength(40))
        .addRoleOption((o) => o.setName('role').setDescription('Faction role').setRequired(true)),
    )
    .addSubcommand((s) =>
      s.setName('remove').setDescription('🕳️ Remove a faction')
        .addStringOption((o) => o.setName('name').setDescription('Faction name').setRequired(true)),
    ),
  category: 'Roles',
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const doc = await getGuildConfig(interaction.guildId);
    const factions = doc.features?.factions?.config?.factions ?? [];

    if (sub === 'add') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
        return interaction.reply({ content: 'You need Manage Server.', flags: MessageFlags.Ephemeral });
      }
      const name = interaction.options.getString('name', true);
      const role = interaction.options.getRole('role', true);
      if (!canManageRole(interaction.guild, interaction.guild.members.me, role)) {
        return interaction.reply({ content: 'Nexus cannot manage that role.', flags: MessageFlags.Ephemeral });
      }
      if (factions.some((f) => f.name.toLowerCase() === name.toLowerCase())) {
        return interaction.reply({ content: 'Faction name already exists.', flags: MessageFlags.Ephemeral });
      }
      factions.push({ name, roleId: role.id });
      await updateGuildConfig(interaction.guildId, {
        'features.factions.enabled': true,
        'features.factions.config.factions': factions,
      });
      return interaction.reply({ content: `Faction **${name}** added.`, flags: MessageFlags.Ephemeral });
    }
    if (sub === 'remove') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
        return interaction.reply({ content: 'You need Manage Server.', flags: MessageFlags.Ephemeral });
      }
      const name = interaction.options.getString('name', true);
      const filtered = factions.filter((f) => f.name.toLowerCase() !== name.toLowerCase());
      await updateGuildConfig(interaction.guildId, { 'features.factions.config.factions': filtered });
      return interaction.reply({ content: `Faction **${name}** removed.`, flags: MessageFlags.Ephemeral });
    }
    if (sub === 'list') {
      if (factions.length === 0) return interaction.reply({ content: 'No factions configured.', flags: MessageFlags.Ephemeral });
      return interaction.reply({
        content: factions.map((f) => `<@&${f.roleId}> — ${f.name}`).join('\n'),
        flags: MessageFlags.Ephemeral,
      });
    }
    if (sub === 'join') {
      const name = interaction.options.getString('name', true);
      try {
        const joined = await setFaction(interaction.member, name);
        return interaction.reply({ content: `You joined **${joined.name}**!`, flags: MessageFlags.Ephemeral });
      } catch (err) {
        return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
      }
    }
    if (sub === 'leave') {
      await leaveFaction(interaction.member);
      return interaction.reply({ content: 'You left your faction.', flags: MessageFlags.Ephemeral });
    }
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'name') return interaction.respond([]);
    const doc = await getGuildConfig(interaction.guildId).catch(() => null);
    const factions = doc?.features?.factions?.config?.factions ?? [];
    const q = String(focused.value ?? '').toLowerCase();
    await interaction.respond(
      factions.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 25).map((f) => ({ name: f.name, value: f.name })),
    );
  },
});

export default [tagrole, faction];