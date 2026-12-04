/**
 * Nexus — security_cmds.js
 *
 * /security <subcommand> — comprehensive security controls
 * /quarantine <action> — manual quarantine operations
 */

import {
  SlashCommandBuilder, PermissionsBitField, EmbedBuilder, MessageFlags,
} from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import { getGuildConfig, updateGuildConfig } from '../global_addons/config_manager.js';
import {
  quarantineMember, releaseQuarantine, listQuarantined,
  activatePanic, deactivatePanic, getLockdownState, lockChannels, unlockChannels,
} from '../features/lockdown_feature.js';
import { resetHeat } from '../features/security_anti_nuke_feature.js';

const ADMIN = [PermissionsBitField.Flags.Administrator];

// ────────────────────────────────────────────────────────────
// /security
// ────────────────────────────────────────────────────────────

const security = defineCommand({
  data: new SlashCommandBuilder()
    .setName('security')
    .setDescription('Security controls')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
    .addSubcommand((s) =>
      s.setName('status').setDescription('Show current security state'),
    )
    .addSubcommand((s) =>
      s.setName('panic').setDescription('Activate panic mode (locks all channels + pauses invites)'),
    )
    .addSubcommand((s) => s.setName('stand-down').setDescription('Deactivate panic mode and unlock'))
    .addSubcommand((s) =>
      s.setName('lockdown')
        .setDescription('Lock a channel or every channel')
        .addChannelOption((o) => o.setName('channel').setDescription('Lock one channel (omit for all)'))
        .addStringOption((o) => o.setName('reason').setDescription('Reason for this security action').setMaxLength(300)),
    )
    .addSubcommand((s) =>
      s.setName('unlock').setDescription('Unlock all locked channels'),
    )
    .addSubcommand((s) =>
      s.setName('anti-nuke')
        .setDescription('Configure anti-nuke')
        .addBooleanOption((o) =>
  o.setName('enabled')
    .setDescription('Enable or disable anti-nuke protection')
    .setRequired(true)
)
        .addStringOption((o) =>
          o.setName('action').setDescription('Punishment').addChoices(
            { name: 'Quarantine', value: 'quarantine' },
            { name: 'Remove roles', value: 'derole' },
            { name: 'Kick', value: 'kick' },
            { name: 'Ban', value: 'ban' },
          ),
        ),
    )
    .addSubcommand((s) => s.setName('reset-heat').setDescription('Reset anti-nuke heat counters')),
  category: 'Administrator',
  permissions: ADMIN,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'status') {
      const state = await getLockdownState(interaction.guildId);
      const quarantined = await listQuarantined(interaction.guildId);
      const doc = await getGuildConfig(interaction.guildId);
      const embed = new EmbedBuilder()
        .setTitle('Security Status')
        .setColor(state.panic ? '#EF4444' : state.active ? '#F59E0B' : '#22C55E')
        .addFields(
          { name: 'Panic mode', value: state.panic ? '**Active**' : 'Inactive', inline: true },
          { name: 'Lockdown', value: state.active ? '**Active**' : 'Inactive', inline: true },
          { name: 'Raid mode', value: state.raidMode ? '**Active**' : 'Inactive', inline: true },
          { name: 'Locked channels', value: String(state.channels?.length ?? 0), inline: true },
          { name: 'Quarantined', value: String(quarantined.length), inline: true },
          { name: 'Anti-nuke', value: doc.features?.anti_nuke?.enabled ? 'Enabled' : 'Disabled', inline: true },
          { name: 'Raid protection', value: doc.features?.raid_protection?.enabled ? 'Enabled' : 'Disabled', inline: true },
          { name: 'Verification', value: doc.features?.verification?.enabled ? 'Enabled' : 'Disabled', inline: true },
        )
        .setTimestamp();
      if (state.activatedAt) embed.addFields({ name: 'Activated', value: `<t:${Math.floor(new Date(state.activatedAt).getTime() / 1000)}:R>` });
      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    if (sub === 'panic') {
      await activatePanic(interaction.guild, interaction.user.tag, 'Manual panic via /security');
      return interaction.reply({ content: '🚨 Panic mode activated. All text channels locked, invites revoked.', flags: MessageFlags.Ephemeral });
    }

    if (sub === 'stand-down') {
      await deactivatePanic(interaction.guild, interaction.user.tag);
      return interaction.reply({ content: '✅ Panic mode deactivated. Channels unlocked.', flags: MessageFlags.Ephemeral });
    }

    if (sub === 'lockdown') {
      const channel = interaction.options.getChannel('channel');
      const reason = interaction.options.getString('reason') ?? null;
      const targets = channel ? [channel.id] : [...interaction.guild.channels.cache.values()].filter((c) => c.isTextBased?.() && !c.isThread?.()).map((c) => c.id);
      await lockChannels(interaction.guild, targets, interaction.user.tag, reason);
      return interaction.reply({ content: `🔒 Locked ${targets.length} channel(s).`, flags: MessageFlags.Ephemeral });
    }

    if (sub === 'unlock') {
      const state = await getLockdownState(interaction.guildId);
      await unlockChannels(interaction.guild, state.channels ?? []);
      return interaction.reply({ content: `🔓 Unlocked ${state.channels?.length ?? 0} channel(s).`, flags: MessageFlags.Ephemeral });
    }

    if (sub === 'anti-nuke') {
      const enabled = interaction.options.getBoolean('enabled', true);
      const action = interaction.options.getString('action') ?? 'quarantine';
      const doc = await getGuildConfig(interaction.guildId);
      const currentCfg = doc.features?.anti_nuke?.config ?? {};
      await updateGuildConfig(interaction.guildId, {
        'features.anti_nuke.enabled': enabled,
        'features.anti_nuke.config': { ...currentCfg, action },
      });
      return interaction.reply({
        content: `Anti-nuke **${enabled ? 'enabled' : 'disabled'}** (action: ${action}).`,
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'reset-heat') {
      resetHeat(interaction.guildId);
      return interaction.reply({ content: 'Anti-nuke heat counters reset.', flags: MessageFlags.Ephemeral });
    }
  },
});

// ────────────────────────────────────────────────────────────
// /quarantine
// ────────────────────────────────────────────────────────────

const quarantine = defineCommand({
  data: new SlashCommandBuilder()
    .setName('quarantine')
    .setDescription('Quarantine operations')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ModerateMembers)
    .addSubcommand((s) =>
      s.setName('add').setDescription('Quarantine a member')
        .addUserOption((o) => o.setName('user').setDescription('Member to quarantine or release').setRequired(true))
        .addStringOption((o) => o.setName('reason').setDescription('Reason for quarantine').setMaxLength(400)),
    )
    .addSubcommand((s) =>
      s.setName('remove').setDescription('Release a quarantined member')
        .addUserOption((o) => o.setName('user').setDescription('Member to quarantine or release').setRequired(true)),
    )
    .addSubcommand((s) => s.setName('list').setDescription('List quarantined members')),
  category: 'Moderation',
  permissions: [PermissionsBitField.Flags.ModerateMembers],
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'add') {
      const user = interaction.options.getUser('user', true);
      try {
        await quarantineMember({
          guild: interaction.guild,
          userId: user.id,
          reason: interaction.options.getString('reason') ?? `By ${interaction.user.tag}`,
          quarantinedBy: interaction.user.id,
        });
        return interaction.reply({ content: `🔒 ${user.tag} quarantined.`, flags: MessageFlags.Ephemeral });
      } catch (err) {
        return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
      }
    }

    if (sub === 'remove') {
      const user = interaction.options.getUser('user', true);
      const ok = await releaseQuarantine(interaction.guild, user.id, interaction.user.tag);
      return interaction.reply({
        content: ok ? `✅ ${user.tag} released.` : 'No quarantine entry found.',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'list') {
      const rows = await listQuarantined(interaction.guildId);
      if (!rows.length) return interaction.reply({ content: 'Nobody is quarantined.', flags: MessageFlags.Ephemeral });
      const embed = new EmbedBuilder()
        .setTitle(`Quarantined (${rows.length})`)
        .setColor('#EF4444')
        .setDescription(rows.map((r) => `<@${r.userId}> — ${r.reason ?? '*(no reason)*'}`).join('\n').slice(0, 4000));
      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
  },
});

export default [security, quarantine];
