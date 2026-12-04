/**
 * Nexus — moderation_cmds.js
 *
 * All moderation commands. Each dispatches to moderation_feature.js.
 * Permission + hierarchy checks are enforced both in the command and in
 * the feature module.
 */

import {
  SlashCommandBuilder,
  PermissionsBitField,
  EmbedBuilder,
  MessageFlags,
} from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import {
  banMember, unbanUser, softbanMember, kickMember, timeoutMember, unmuteMember,
  warnMember, getWarnings, clearWarnings, getCase, listCases,
  purgeMessages, setSlowmode, lockChannel, unlockChannel,
  requireBotPermission,
} from '../features/moderation_feature.js';

const DURATION_RE = /^(\d+)\s*(s|m|h|d|w)$/i;
function parseDuration(input) {
  const m = String(input).trim().match(DURATION_RE);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  const unit = m[2].toLowerCase();
  return n * { s: 1000, m: 60_000, h: 3600_000, d: 86_400_000, w: 604_800_000 }[unit];
}

const MOD_PERMS = [PermissionsBitField.Flags.ModerateMembers];

// ────────────────────────────────────────────────────────────
// /ban
// ────────────────────────────────────────────────────────────

const ban = defineCommand({
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('🚫 Ban a member')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.BanMembers)
    .addUserOption((o) => o.setName('user').setDescription('User to ban').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setMaxLength(500))
    .addIntegerOption((o) => o.setName('delete_days').setDescription('Delete message days (0-7)').setMinValue(0).setMaxValue(7)),
  category: 'Moderation',
  permissions: [PermissionsBitField.Flags.BanMembers],
  async execute(interaction) {
    if (!(await requireBotPermission(interaction, PermissionsBitField.Flags.BanMembers))) {
      return interaction.reply({ content: 'Nexus lacks **Ban Members**.', flags: MessageFlags.Ephemeral });
    }
    const user = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason') ?? null;
    const deleteDays = interaction.options.getInteger('delete_days') ?? 0;
    try {
      const c = await banMember({ guild: interaction.guild, user, moderator: interaction.user, reason, deleteMessageDays: deleteDays });
      return interaction.reply({ content: `Banned ${user.tag}. Case **#${c.caseId}**.`, flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

// ────────────────────────────────────────────────────────────
// /unban
// ────────────────────────────────────────────────────────────

const unban = defineCommand({
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('❤️ Unban a user ID')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.BanMembers)
    .addStringOption((o) => o.setName('user_id').setDescription('User ID to unban').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setMaxLength(500)),
  category: 'Moderation',
  permissions: [PermissionsBitField.Flags.BanMembers],
  async execute(interaction) {
    const userId = interaction.options.getString('user_id', true);
    if (!/^\d{17,20}$/.test(userId)) {
      return interaction.reply({ content: 'Invalid user ID.', flags: MessageFlags.Ephemeral });
    }
    try {
      const c = await unbanUser({ guild: interaction.guild, userId, moderator: interaction.user, reason: interaction.options.getString('reason') ?? null });
      return interaction.reply({ content: `Unbanned <@${userId}>. Case **#${c.caseId}**.`, flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

// ────────────────────────────────────────────────────────────
// /softban
// ────────────────────────────────────────────────────────────

const softban = defineCommand({
  data: new SlashCommandBuilder()
    .setName('softban')
    .setDescription('🍯 Ban then immediately unban a user (deletes messages)')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.BanMembers)
    .addUserOption((o) => o.setName('user').setDescription('User').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setMaxLength(500))
    .addIntegerOption((o) => o.setName('delete_days').setDescription('Days of messages to delete (1-7)').setMinValue(1).setMaxValue(7)),
  category: 'Moderation',
  permissions: [PermissionsBitField.Flags.BanMembers],
  async execute(interaction) {
    if (!(await requireBotPermission(interaction, PermissionsBitField.Flags.BanMembers))) {
      return interaction.reply({ content: 'Nexus lacks **Ban Members**.', flags: MessageFlags.Ephemeral });
    }
    const user = interaction.options.getUser('user', true);
    try {
      const c = await softbanMember({
        guild: interaction.guild,
        user,
        moderator: interaction.user,
        reason: interaction.options.getString('reason') ?? null,
        deleteMessageDays: interaction.options.getInteger('delete_days') ?? 1,
      });
      return interaction.reply({ content: `Softbanned ${user.tag}. Case **#${c.caseId}**.`, flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

// ────────────────────────────────────────────────────────────
// /kick
// ────────────────────────────────────────────────────────────

const kick = defineCommand({
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('🌚 Kick a member')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.KickMembers)
    .addUserOption((o) => o.setName('user').setDescription('Member').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setMaxLength(500)),
  category: 'Moderation',
  permissions: [PermissionsBitField.Flags.KickMembers],
  async execute(interaction) {
    if (!(await requireBotPermission(interaction, PermissionsBitField.Flags.KickMembers))) {
      return interaction.reply({ content: 'Nexus lacks **Kick Members**.', flags: MessageFlags.Ephemeral });
    }
    const user = interaction.options.getUser('user', true);
    try {
      const c = await kickMember({ guild: interaction.guild, user, moderator: interaction.user, reason: interaction.options.getString('reason') ?? null });
      return interaction.reply({ content: `Kicked ${user.tag}. Case **#${c.caseId}**.`, flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

// ────────────────────────────────────────────────────────────
// /timeout / /unmute
// ────────────────────────────────────────────────────────────

const timeout = defineCommand({
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('🕰️ Timeout a member')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('Member').setRequired(true))
    .addStringOption((o) => o.setName('duration').setDescription('e.g. 30m, 2h, 1d').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setMaxLength(500)),
  category: 'Moderation',
  permissions: MOD_PERMS,
  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const durationStr = interaction.options.getString('duration', true);
    const durationMs = parseDuration(durationStr);
    if (!durationMs) return interaction.reply({ content: 'Invalid duration. Use 30m, 2h, 1d.', flags: MessageFlags.Ephemeral });
    try {
      const c = await timeoutMember({
        guild: interaction.guild,
        user,
        moderator: interaction.user,
        reason: interaction.options.getString('reason') ?? null,
        durationMs,
      });
      return interaction.reply({ content: `Timed out ${user.tag} for ${durationStr}. Case **#${c.caseId}**.`, flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const unmute = defineCommand({
  data: new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('🗳️ Remove a member\'s timeout')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('Member').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setMaxLength(500)),
  category: 'Moderation',
  permissions: MOD_PERMS,
  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    try {
      const c = await unmuteMember({ guild: interaction.guild, user, moderator: interaction.user, reason: interaction.options.getString('reason') ?? null });
      return interaction.reply({ content: `Unmuted ${user.tag}. Case **#${c.caseId}**.`, flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

// ────────────────────────────────────────────────────────────
// /warn / /warnings / /clearwarns
// ────────────────────────────────────────────────────────────

const warn = defineCommand({
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('🛑 Warn a member')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('Member').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(true).setMaxLength(500)),
  category: 'Moderation',
  permissions: MOD_PERMS,
  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    try {
      const c = await warnMember({ guild: interaction.guild, user, moderator: interaction.user, reason: interaction.options.getString('reason', true) });
      return interaction.reply({ content: `Warned ${user.tag}. Case **#${c.caseId}**.`, flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const warnings = defineCommand({
  data: new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('📕 List warnings for a member')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('Member').setRequired(true)),
  category: 'Moderation',
  permissions: MOD_PERMS,
  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const list = await getWarnings(interaction.guildId, user.id);
    if (!list.length) return interaction.reply({ content: 'No warnings.', flags: MessageFlags.Ephemeral });
    const embed = new EmbedBuilder()
      .setTitle(`Warnings for ${user.tag}`)
      .setColor('#EF4444')
      .setDescription(
        list
          .map((w) => `**#${w.caseId}** — ${w.reason ?? '*(no reason)*'} — <t:${Math.floor(w.createdAt.getTime() / 1000)}:R>`)
          .join('\n')
          .slice(0, 4000),
      );
    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
});

const clearwarns = defineCommand({
  data: new SlashCommandBuilder()
    .setName('clearwarns')
    .setDescription('💎 Clear all warnings for a member')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('Member').setRequired(true)),
  category: 'Moderation',
  permissions: MOD_PERMS,
  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const n = await clearWarnings(interaction.guildId, user.id);
    return interaction.reply({ content: `Cleared **${n}** warning(s).`, flags: MessageFlags.Ephemeral });
  },
});

// ────────────────────────────────────────────────────────────
// /case
// ────────────────────────────────────────────────────────────

const caseCmd = defineCommand({
  data: new SlashCommandBuilder()
    .setName('case')
    .setDescription('🧾 View a moderation case')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ModerateMembers)
    .addIntegerOption((o) => o.setName('case_id').setDescription('Case ID').setRequired(true).setMinValue(1)),
  category: 'Moderation',
  permissions: MOD_PERMS,
  async execute(interaction) {
    const id = interaction.options.getInteger('case_id', true);
    const c = await getCase(interaction.guildId, id);
    if (!c) return interaction.reply({ content: `No case **#${id}**.`, flags: MessageFlags.Ephemeral });
    const embed = new EmbedBuilder()
      .setTitle(`Case #${c.caseId} — ${c.type.toUpperCase()}`)
      .setColor('#8B5CF6')
      .addFields(
        { name: 'Target', value: `<@${c.targetId}> (${c.targetId})`, inline: true },
        { name: 'Moderator', value: `<@${c.moderatorId}>`, inline: true },
        { name: 'Reason', value: c.reason ?? '*(none)*' },
      )
      .setTimestamp(c.createdAt);
    if (c.duration) embed.addFields({ name: 'Duration', value: `${Math.round(c.duration / 1000)}s`, inline: true });
    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
});

// ────────────────────────────────────────────────────────────
// /purge / /slowmode / /lock / /unlock
// ────────────────────────────────────────────────────────────

const purge = defineCommand({
  data: new SlashCommandBuilder()
    .setName('purge')
    .setDescription('🧹 Bulk delete recent messages')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageMessages)
    .addIntegerOption((o) => o.setName('count').setDescription('1-100').setRequired(true).setMinValue(1).setMaxValue(100))
    .addUserOption((o) => o.setName('user').setDescription('Only delete from this user'))
    .addBooleanOption((o) => o.setName('bots').setDescription('Only delete bot messages')),
  category: 'Moderation',
  permissions: [PermissionsBitField.Flags.ManageMessages],
  async execute(interaction) {
    if (!(await requireBotPermission(interaction, PermissionsBitField.Flags.ManageMessages))) {
      return interaction.reply({ content: 'Nexus lacks **Manage Messages**.', flags: MessageFlags.Ephemeral });
    }
    const count = interaction.options.getInteger('count', true);
    const user = interaction.options.getUser('user');
    const bots = interaction.options.getBoolean('bots') ?? false;
    try {
      const res = await purgeMessages(interaction.channel, count, { filterUserId: user?.id, filterBots: bots });
      await interaction.reply({
        content: `Deleted **${res.deleted}** message(s).${res.skipped ? ` Skipped **${res.skipped}** (too old).` : ''}`,
        flags: MessageFlags.Ephemeral,
      });
    } catch (err) {
      await interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const slowmode = defineCommand({
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('⌛ Set channel slowmode')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageChannels)
    .addIntegerOption((o) => o.setName('seconds').setDescription('0 to disable').setRequired(true).setMinValue(0).setMaxValue(21600)),
  category: 'Moderation',
  permissions: [PermissionsBitField.Flags.ManageChannels],
  async execute(interaction) {
    const seconds = interaction.options.getInteger('seconds', true);
    try {
      await setSlowmode(interaction.channel, seconds, interaction.user);
      return interaction.reply({ content: `Slowmode set to **${seconds}s**.`, flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const lock = defineCommand({
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('🔒 Lock the current channel')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageChannels)
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setMaxLength(400)),
  category: 'Moderation',
  permissions: [PermissionsBitField.Flags.ManageChannels],
  async execute(interaction) {
    try {
      await lockChannel(interaction.channel, interaction.user, interaction.options.getString('reason') ?? null);
      return interaction.reply({ content: '🔒 Channel locked.', flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const unlock = defineCommand({
  data: new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('🔓 Unlock the current channel')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageChannels)
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setMaxLength(400)),
  category: 'Moderation',
  permissions: [PermissionsBitField.Flags.ManageChannels],
  async execute(interaction) {
    try {
      await unlockChannel(interaction.channel, interaction.user, interaction.options.getString('reason') ?? null);
      return interaction.reply({ content: '🔓 Channel unlocked.', flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

void listCases;

export default [ban, unban, softban, kick, timeout, unmute, warn, warnings, clearwarns, caseCmd, purge, slowmode, lock, unlock];