/**
 * Nexus — economy_cmds.js
 *
 * Member economy commands: /balance /deposit /withdraw /work /daily /crime
 * /hunt /fish /rob /give /slots /flip /bet /baltop
 */

import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import { formatRemaining } from '../global_addons/cooldown_manager.js';
import {
  getOrCreateAccount, deposit, withdraw, transfer,
  doWork, doDaily, doCrime, doHunt, doFish, doRob,
  playSlots, playFlip, playBet, getEconomyLeaderboard,
  getEconomyConfig,
} from '../features/economy_feature.js';

const CURRENCY_MARK = '♏';

function fmtCooldown(remainingMs) {
  return formatRemaining(Math.max(0, remainingMs));
}

// ────────────────────────────────────────────────────────────
// /balance
// ────────────────────────────────────────────────────────────

const balance = defineCommand({
  data: new SlashCommandBuilder()
    .setName('balance')
    .setDescription('👛 Show wallet and bank balance')
    .addUserOption((o) => o.setName('user').setDescription('View another member')),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    const target = interaction.options.getUser('user') ?? interaction.user;
    const cfg = await getEconomyConfig(interaction.guildId);
    const acct = await getOrCreateAccount(interaction.guildId, target.id);
    const total = (acct.wallet ?? 0) + (acct.bank ?? 0);

    const embed = new EmbedBuilder()
      .setTitle(`${target.username}'s balance`)
      .setColor('#8B5CF6')
      .addFields(
        { name: 'Wallet', value: `${cfg.currencySymbol} ${acct.wallet ?? 0}`, inline: true },
        { name: 'Bank', value: `${cfg.currencySymbol} ${acct.bank ?? 0} / ${cfg.bankCapacity}`, inline: true },
        { name: 'Total', value: `${cfg.currencySymbol} ${total}`, inline: true },
        { name: 'Daily streak', value: String(acct.stats?.dailyStreak ?? 0), inline: true },
      )
      .setTimestamp();
    return interaction.reply({ embeds: [embed] });
  },
});

// ────────────────────────────────────────────────────────────
// /deposit / /withdraw
// ────────────────────────────────────────────────────────────

const depositCmd = defineCommand({
  data: new SlashCommandBuilder()
    .setName('deposit')
    .setDescription('Deposit wallet coins into your bank')
    .addIntegerOption((o) => o.setName('amount').setDescription('Amount (or 0 for all)').setRequired(true).setMinValue(0)),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    const raw = interaction.options.getInteger('amount', true);
    const acct = await getOrCreateAccount(interaction.guildId, interaction.user.id);
    const amount = raw === 0 ? acct.wallet ?? 0 : raw;
    try {
      const res = await deposit({ guildId: interaction.guildId, userId: interaction.user.id, amount });
      const cap = res.capped ? ' (bank limit reached, partial deposit)' : '';
      return interaction.reply({ content: `Deposited **${res.deposited}** into your bank${cap}.`, flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const withdrawCmd = defineCommand({
  data: new SlashCommandBuilder()
    .setName('withdraw')
    .setDescription('Withdraw bank coins into your wallet')
    .addIntegerOption((o) => o.setName('amount').setDescription('Amount (or 0 for all)').setRequired(true).setMinValue(0)),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    const raw = interaction.options.getInteger('amount', true);
    const acct = await getOrCreateAccount(interaction.guildId, interaction.user.id);
    const amount = raw === 0 ? acct.bank ?? 0 : raw;
    try {
      const res = await withdraw({ guildId: interaction.guildId, userId: interaction.user.id, amount });
      return interaction.reply({ content: `Withdrew **${amount}** to your wallet.`, flags: MessageFlags.Ephemeral });
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

// ────────────────────────────────────────────────────────────
// /work / /daily / /crime / /hunt / /fish
// ────────────────────────────────────────────────────────────

const work = defineCommand({
  data: new SlashCommandBuilder().setName('work').setDescription('Work for some coins'),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    try {
      const res = await doWork(interaction.guildId, interaction.user.id);
      return interaction.reply(`💼 You earned **${CURRENCY_MARK} ${res.amount}**! Wallet: **${res.account.wallet}**.`);
    } catch (err) {
      if (err.remaining != null) return interaction.reply({ content: `⏳ Try again in **${fmtCooldown(err.remaining)}**.`, flags: MessageFlags.Ephemeral });
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const daily = defineCommand({
  data: new SlashCommandBuilder().setName('daily').setDescription('Claim your daily reward'),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    try {
      const res = await doDaily(interaction.guildId, interaction.user.id);
      return interaction.reply(`🎁 Daily reward: **${CURRENCY_MARK} ${res.amount}** (streak ${res.streak}). Wallet: **${res.account.wallet}**.`);
    } catch (err) {
      if (err.remaining != null) return interaction.reply({ content: `⏳ Come back in **${fmtCooldown(err.remaining)}**.`, flags: MessageFlags.Ephemeral });
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const crime = defineCommand({
  data: new SlashCommandBuilder().setName('crime').setDescription('Attempt a risky crime'),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    try {
      const res = await doCrime(interaction.guildId, interaction.user.id);
      if (res.success) return interaction.reply(`😈 Crime succeeded! You gained **${CURRENCY_MARK} ${res.amount}**.`);
      return interaction.reply(`🚔 Busted! You paid a fine of **${CURRENCY_MARK} ${res.fine}**.`);
    } catch (err) {
      if (err.remaining != null) return interaction.reply({ content: `⏳ Lay low for **${fmtCooldown(err.remaining)}**.`, flags: MessageFlags.Ephemeral });
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const hunt = defineCommand({
  data: new SlashCommandBuilder().setName('hunt').setDescription('Hunt for coins'),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    try {
      const res = await doHunt(interaction.guildId, interaction.user.id);
      return interaction.reply(`🏹 Hunt succeeded! You earned **${CURRENCY_MARK} ${res.amount}**.`);
    } catch (err) {
      if (err.remaining != null) return interaction.reply({ content: `⏳ Try again in **${fmtCooldown(err.remaining)}**.`, flags: MessageFlags.Ephemeral });
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const fish = defineCommand({
  data: new SlashCommandBuilder().setName('fish').setDescription('Catch a fish for coins'),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    try {
      const res = await doFish(interaction.guildId, interaction.user.id);
      return interaction.reply(`🎣 You caught a fish worth **${CURRENCY_MARK} ${res.amount}**!`);
    } catch (err) {
      if (err.remaining != null) return interaction.reply({ content: `⏳ Try again in **${fmtCooldown(err.remaining)}**.`, flags: MessageFlags.Ephemeral });
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

// ────────────────────────────────────────────────────────────
// /rob / /give
// ────────────────────────────────────────────────────────────

const rob = defineCommand({
  data: new SlashCommandBuilder()
    .setName('rob')
    .setDescription('Attempt to rob another member')
    .addUserOption((o) => o.setName('user').setDescription('Who to rob').setRequired(true)),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    const target = interaction.options.getUser('user', true);
    if (target.bot) return interaction.reply({ content: 'Bots are not robbable.', flags: MessageFlags.Ephemeral });
    try {
      const res = await doRob({ guildId: interaction.guildId, robberId: interaction.user.id, targetId: target.id });
      if (res.success) {
        return interaction.reply(`🥷 You stole **${CURRENCY_MARK} ${res.amount}** from ${target}.`);
      }
      return interaction.reply(`🚔 You were caught! Fine: **${CURRENCY_MARK} ${res.fine}**.`);
    } catch (err) {
      if (err.remaining != null) return interaction.reply({ content: `⏳ Try again in **${fmtCooldown(err.remaining)}**.`, flags: MessageFlags.Ephemeral });
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const give = defineCommand({
  data: new SlashCommandBuilder()
    .setName('give')
    .setDescription('Transfer coins to another member')
    .addUserOption((o) => o.setName('user').setDescription('Recipient').setRequired(true))
    .addIntegerOption((o) => o.setName('amount').setDescription('Amount').setRequired(true).setMinValue(1)),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    const target = interaction.options.getUser('user', true);
    const amount = interaction.options.getInteger('amount', true);
    if (target.bot) return interaction.reply({ content: 'Cannot transfer to bots.', flags: MessageFlags.Ephemeral });
    if (target.id === interaction.user.id) return interaction.reply({ content: 'Cannot transfer to yourself.', flags: MessageFlags.Ephemeral });
    try {
      await transfer({ guildId: interaction.guildId, fromUserId: interaction.user.id, toUserId: target.id, amount });
      return interaction.reply(`✅ Sent **${CURRENCY_MARK} ${amount}** to ${target}.`);
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

// ────────────────────────────────────────────────────────────
// /slots / /flip / /bet
// ────────────────────────────────────────────────────────────

const slots = defineCommand({
  data: new SlashCommandBuilder()
    .setName('slots')
    .setDescription('Play the slot machine')
    .addIntegerOption((o) => o.setName('bet').setDescription('Bet amount').setRequired(true).setMinValue(1)),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    const bet = interaction.options.getInteger('bet', true);
    try {
      const res = await playSlots({ guildId: interaction.guildId, userId: interaction.user.id, bet });
      const board = res.reels.join(' | ');
      const outcome = res.multiplier === 0 ? '💨 No win.' : `🎉 Win ${res.multiplier}× — **${CURRENCY_MARK} ${res.payout}**!`;
      return interaction.reply(`🎰 ${board}\n${outcome}`);
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const flip = defineCommand({
  data: new SlashCommandBuilder()
    .setName('flip')
    .setDescription('Flip a coin — heads or tails')
    .addIntegerOption((o) => o.setName('bet').setDescription('Bet amount').setRequired(true).setMinValue(1))
    .addStringOption((o) =>
      o.setName('choice').setDescription('Heads or tails').setRequired(true).addChoices(
        { name: 'Heads', value: 'heads' },
        { name: 'Tails', value: 'tails' },
      ),
    ),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    const bet = interaction.options.getInteger('bet', true);
    const choice = interaction.options.getString('choice', true);
    try {
      const res = await playFlip({ guildId: interaction.guildId, userId: interaction.user.id, bet, choice });
      return interaction.reply(
        res.won
          ? `🪙 **${res.result}** — you won **${CURRENCY_MARK} ${res.payout}**!`
          : `🪙 **${res.result}** — you lost **${CURRENCY_MARK} ${bet}**.`,
      );
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

const bet = defineCommand({
  data: new SlashCommandBuilder()
    .setName('bet')
    .setDescription('Roll against the house — higher wins 2x, tie refunds')
    .addIntegerOption((o) => o.setName('bet').setDescription('Bet amount').setRequired(true).setMinValue(1)),
  category: 'Economy',
  featureKey: 'economy',
  async execute(interaction) {
    const betAmount = interaction.options.getInteger('bet', true);
    try {
      const res = await playBet({ guildId: interaction.guildId, userId: interaction.user.id, bet: betAmount });
      if (res.payout === betAmount * 2) return interaction.reply(`🎲 You **${res.playerRoll}** vs house **${res.houseRoll}** — you won **${CURRENCY_MARK} ${res.payout}**!`);
      if (res.payout === betAmount) return interaction.reply(`🎲 You **${res.playerRoll}** vs house **${res.houseRoll}** — tie, bet refunded.`);
      return interaction.reply(`🎲 You **${res.playerRoll}** vs house **${res.houseRoll}** — you lost **${CURRENCY_MARK} ${betAmount}**.`);
    } catch (err) {
      return interaction.reply({ content: err.message, flags: MessageFlags.Ephemeral });
    }
  },
});

// ────────────────────────────────────────────────────────────
// /baltop
// ────────────────────────────────────────────────────────────

const baltop = defineCommand({
  data: new SlashCommandBuilder()
    .setName('baltop')
    .setDescription('Show the wealthiest members')
    .addIntegerOption((o) => o.setName('limit').setDescription('1–25').setMinValue(1).setMaxValue(25)),
  category: 'Economy',
  featureKey: 'economy',
  defer: 'ephemeral',
  async execute(interaction) {
    const limit = interaction.options.getInteger('limit') ?? 10;
    const rows = await getEconomyLeaderboard(interaction.guildId, limit);
    if (rows.length === 0) return interaction.editReply({ content: 'No economy data yet.' });
    const lines = rows.map((r, i) => `#${i + 1} <@${r.userId}> — ${CURRENCY_MARK} ${r.total} _(w: ${r.wallet} / b: ${r.bank})_`);
    return interaction.editReply({ content: lines.join('\n').slice(0, 4000) });
  },
});

export default [balance, depositCmd, withdrawCmd, work, daily, crime, hunt, fish, rob, give, slots, flip, bet, baltop];