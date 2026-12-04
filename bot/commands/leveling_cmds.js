/**
 * Nexus — leveling_cmds.js
 *
 * Member commands: /rank, /level, /leaderboard, /rankcard
 * Admin commands:  /addxp, /removexp, /setlevel, /resetxp
 */

import {
  SlashCommandBuilder,
  PermissionsBitField,
  MessageFlags,
  AttachmentBuilder,
} from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import {
  getUserStats, getRank, getLeaderboard, renderRankCard,
  addXp, setLevel, resetXp, getOrCreateRankCard,
} from '../features/leveling_feature.js';
import { updateGuildConfig } from '../global_addons/config_manager.js';

// ────────────────────────────────────────────────────────────
// /rank
// ────────────────────────────────────────────────────────────

const rank = defineCommand({
  data: new SlashCommandBuilder()
    .setName('rank')
    .setDescription('🏆 Show your level rank card')
    .addUserOption((o) => o.setName('user').setDescription('View another member').setRequired(false)),
  category: 'Levels',
  featureKey: 'levels',
  defer: 'public',
  async execute(interaction) {
    const target = interaction.options.getUser('user') ?? interaction.user;
    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (!member) return interaction.editReply({ content: 'Member not found.' });

    const stats = await getUserStats(interaction.guildId, target.id);
    const rankPosition = await getRank(interaction.guildId, target.id);
    const custom = await getOrCreateRankCard(interaction.guildId, target.id);

    try {
      const file = await renderRankCard(member, stats, rankPosition, custom);
      return interaction.editReply({ files: [file] });
    } catch {
      return interaction.editReply({
        content: `${target.username} — Level **${stats.level}** — Rank **#${rankPosition}** — ${stats.xp}/${stats.needed} XP`,
      });
    }
  },
});

// ────────────────────────────────────────────────────────────
// /leaderboard
// ────────────────────────────────────────────────────────────

const leaderboard = defineCommand({
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('📊 Show the XP leaderboard')
    .addIntegerOption((o) =>
      o.setName('limit').setDescription('How many to show (max 20)').setMinValue(1).setMaxValue(20).setRequired(false),
    ),
  category: 'Levels',
  featureKey: 'levels',
  defer: 'ephemeral',
  async execute(interaction) {
    const limit = interaction.options.getInteger('limit') ?? 10;
    const rows = await getLeaderboard(interaction.guildId, limit);
    if (rows.length === 0) return interaction.editReply({ content: 'No XP yet.' });
    const lines = rows.map((r, i) => `#${i + 1} <@${r.userId}> — L${r.level} (${r.totalXp} XP)`);
    return interaction.editReply({ content: lines.join('\n').slice(0, 4000) });
  },
});

// ────────────────────────────────────────────────────────────
// /rankcard
// ────────────────────────────────────────────────────────────

const rankcard = defineCommand({
  data: new SlashCommandBuilder()
    .setName('rankcard')
    .setDescription('🪧 Customize your rank card')
    .addStringOption((o) => o.setName('accent_color').setDescription('Hex color e.g. #8B5CF6').setRequired(true))
    .addStringOption((o) => o.setName('background_url').setDescription('Background image URL').setRequired(false)),
  category: 'Levels',
  featureKey: 'levels',
  async execute(interaction) {
    const bg = interaction.options.getString('background_url');
    const accent = interaction.options.getString('accent_color');

    if (accent && !/^#[0-9a-f]{6}$/i.test(accent)) {
      return interaction.reply({ content: 'Accent must be a hex color like #8B5CF6.', flags: MessageFlags.Ephemeral });
    }

    const card = await getOrCreateRankCard(interaction.guildId, interaction.user.id);
    if (bg !== null && bg !== undefined) card.backgroundUrl = bg || null;
    if (accent) card.accentColor = accent.toUpperCase();
    await card.save();
    return interaction.reply({ content: 'Rank card updated.', flags: MessageFlags.Ephemeral });
  },
});

// ────────────────────────────────────────────────────────────
// Admin: /addxp, /removexp, /setlevel, /resetxp
// ────────────────────────────────────────────────────────────

const XP_ADMIN = [PermissionsBitField.Flags.ManageGuild];

const addxp = defineCommand({
  data: new SlashCommandBuilder()
    .setName('addxp').setDescription('💳 Add XP to a member')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
    .addUserOption((o) =>
  o.setName('user')
    .setDescription('Member whose XP or level will be changed')
    .setRequired(true)
)
    .addIntegerOption((o) => o.setName('amount').setDescription('XP amount').setRequired(true).setMinValue(1)),
  category: 'Administrator',
  permissions: XP_ADMIN,
  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const amount = interaction.options.getInteger('amount', true);
    const res = await addXp(interaction.guildId, user.id, amount);
    return interaction.reply({ content: `Added ${amount} XP to ${user}. New level: **${res.level}**.`, flags: MessageFlags.Ephemeral });
  },
});

const removexp = defineCommand({
  data: new SlashCommandBuilder()
    .setName('removexp').setDescription('⛔ Remove XP from a member')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
    .addUserOption((o) =>
  o.setName('user')
    .setDescription('Member whose XP or level will be changed')
    .setRequired(true)
)
    .addIntegerOption((o) => o.setName('amount').setDescription('XP amount').setRequired(true).setMinValue(1)),
  category: 'Administrator',
  permissions: XP_ADMIN,
  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const amount = interaction.options.getInteger('amount', true);
    const res = await addXp(interaction.guildId, user.id, -amount);
    return interaction.reply({ content: `Removed ${amount} XP from ${user}. Level: **${res.level}**.`, flags: MessageFlags.Ephemeral });
  },
});

const setlevel = defineCommand({
  data: new SlashCommandBuilder()
    .setName('setlevel').setDescription('📈 Set a member\'s level')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
    .addUserOption((o) =>
  o.setName('user')
    .setDescription('Member whose XP or level will be changed')
    .setRequired(true)
)
    .addIntegerOption((o) => o.setName('level').setDescription('Level').setRequired(true).setMinValue(0)),
  category: 'Administrator',
  permissions: XP_ADMIN,
  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const level = interaction.options.getInteger('level', true);
    await setLevel(interaction.guildId, user.id, level);
    return interaction.reply({ content: `${user} is now level **${level}**.`, flags: MessageFlags.Ephemeral });
  },
});

export default [rank, leaderboard, rankcard, addxp, removexp, setlevel];
