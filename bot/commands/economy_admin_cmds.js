/**
 * Nexus — economy_admin_cmds.js
 */

import {
  SlashCommandBuilder, PermissionsBitField, MessageFlags,
} from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import { credit, debit, getOrCreateAccount } from '../features/economy_feature.js';

const ADMIN = [PermissionsBitField.Flags.ManageGuild];

const credit_ = defineCommand({
  data: new SlashCommandBuilder()
    .setName('credit')
    .setDescription('♏ Add echo to a member')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
    .addUserOption((o) => o.setName('user').setDescription('Member whose balance will change').setRequired(true))
    .addIntegerOption((o) => o.setName('amount').setDescription('Amount of currency').setRequired(true).setMinValue(1).setMaxValue(1_000_000))
    .addStringOption((o) => o.setName('reason').setDescription('Reason for this balance adjustment').setMaxLength(200)),
  category: 'Administrator',
  permissions: ADMIN,
  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const amount = interaction.options.getInteger('amount', true);
    const reason = interaction.options.getString('reason');
    const updated = await credit({
      guildId: interaction.guildId, userId: user.id, amount,
      type: 'admin', reason: reason ?? `Credited by ${interaction.user.tag}`,
      metadata: { adminId: interaction.user.id },
    });
    return interaction.reply({
      content: `Credited **${amount}** to ${user}. New wallet: **${updated.wallet}**.`,
      flags: MessageFlags.Ephemeral,
    });
  },
});

const debit_ = defineCommand({
  data: new SlashCommandBuilder()
    .setName('debit')
    .setDescription('🛒 Remove currency from a member')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
    .addUserOption((o) => o.setName('user').setDescription('Member whose balance will change').setRequired(true))
    .addIntegerOption((o) => o.setName('amount').setDescription('Amount of currency').setRequired(true).setMinValue(1).setMaxValue(1_000_000))
    .addStringOption((o) => o.setName('reason').setDescription('Reason for this balance adjustment').setMaxLength(200)),
  category: 'Administrator',
  permissions: ADMIN,
  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const amount = interaction.options.getInteger('amount', true);
    const reason = interaction.options.getString('reason');
    await getOrCreateAccount(interaction.guildId, user.id);
    try {
      const updated = await debit({
        guildId: interaction.guildId, userId: user.id, amount,
        type: 'admin', reason: reason ?? `Debited by ${interaction.user.tag}`,
        metadata: { adminId: interaction.user.id },
      });
      return interaction.reply({
        content: `Debited **${amount}** from ${user}. New wallet: **${updated.wallet}**.`,
        flags: MessageFlags.Ephemeral,
      });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

export default [credit_, debit_];