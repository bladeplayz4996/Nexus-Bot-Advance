/**
 * Nexus — temp_role_cmds.js
 *
 * /temprole — grant a role for a duration and revoke on command.
 */

import { SlashCommandBuilder, PermissionsBitField, MessageFlags } from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import { grantTempRole, revokeTempRole } from '../features/temp_role_feature.js';

const DURATION_RE = /^(\d+)\s*(s|m|h|d|w)$/i;

function parseDuration(input) {
  const m = String(input).trim().match(DURATION_RE);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  const unit = m[2].toLowerCase();
  const ms = { s: 1000, m: 60_000, h: 3600_000, d: 86_400_000, w: 604_800_000 }[unit];
  return n * ms;
}

const temprole = defineCommand({
  data: new SlashCommandBuilder()
    .setName('temprole')
    .setDescription('⏲️ Grant or revoke a temporary role')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageRoles)
    .addSubcommand((s) =>
      s
        .setName('grant')
        .setDescription('Grant a temp role')
        .addUserOption((o) =>
  o.setName('user')
    .setDescription('Member who will receive the temporary role')
    .setRequired(true)
)
        .addRoleOption((o) =>
          o.setName('role')
            .setDescription('Temporary role to grant')
            .setRequired(true)
        )
        .addStringOption((o) =>
          o.setName('duration').setDescription('e.g. 30m, 2h, 3d, 1w').setRequired(true),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName('revoke')
        .setDescription('❎ Revoke a temp role')
        .addUserOption((o) =>
  o.setName('user')
    .setDescription('Member whose temporary role will be revoked')
    .setRequired(true)
)
        .addRoleOption((o) =>
          o.setName('role')
            .setDescription('Temporary role to revoke')
            .setRequired(true)
        ),
    ),
  category: 'Roles',
  permissions: [PermissionsBitField.Flags.ManageRoles],
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const user = interaction.options.getUser('user', true);
    const role = interaction.options.getRole('role', true);
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!member) return interaction.reply({ content: 'Member not found.', flags: MessageFlags.Ephemeral });

    if (sub === 'grant') {
      const duration = parseDuration(interaction.options.getString('duration', true));
      if (!duration) return interaction.reply({ content: 'Invalid duration. Examples: 30m, 2h, 3d.', flags: MessageFlags.Ephemeral });
      try {
        const expiresAt = await grantTempRole({
          member, role, durationMs: duration, grantedBy: interaction.user.id,
        });
        return interaction.reply({
          content: `${role} granted to ${user} until <t:${Math.floor(expiresAt.getTime() / 1000)}:R>.`,
          flags: MessageFlags.Ephemeral,
        });
      } catch (err) {
        return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
      }
    }

    const ok = await revokeTempRole(interaction.guild, user.id, role.id);
    return interaction.reply({
      content: ok ? 'Role revoked.' : 'No matching temp role entry.',
      flags: MessageFlags.Ephemeral,
    });
  },
});

export default [temprole];
