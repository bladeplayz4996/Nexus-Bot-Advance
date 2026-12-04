/**
 * Nexus — games_cmds.js
 *
 * Interactive mini-games dispatched via game_feature.js.
 */

import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { defineCommand } from '../global_addons/command_manager.js';
import {
  startTicTacToe, startConnect4, rpsChoices, startWordGuess, startTrivia, startTruthOrDare,
} from '../features/games_feature.js';
import { setMessageId } from '../features/game_session_feature.js';

async function sendAndTrack(interaction, game) {
  await interaction.reply({
    content: game.payload.content,
    embeds: game.payload.embeds,
    components: game.payload.components,
  });
  if (game.sessionId) {
    const msg = await interaction.fetchReply().catch(() => null);
    if (msg) setMessageId(game.sessionId, msg.id);
  }
}

function withOpponent(name, description) {
  return new SlashCommandBuilder()
    .setName(name)
    .setDescription(description)
    .addUserOption((o) => o.setName('opponent').setDescription('Who to play with').setRequired(true));
}

const tictactoe = defineCommand({
  data: withOpponent('tictactoe', '⭕ Play Tic-Tac-Toe with bot or another member'),
  category: 'Games',
  cooldownMs: 5_000,
  async execute(interaction) {
    const opponent = interaction.options.getUser('opponent', true);
    if (opponent.bot) return interaction.reply({ content: 'Pick a human opponent.', flags: MessageFlags.Ephemeral });
    if (opponent.id === interaction.user.id) return interaction.reply({ content: 'Pick someone else.', flags: MessageFlags.Ephemeral });
    const game = startTicTacToe(interaction, opponent);
    await sendAndTrack(interaction, game);
  },
});

const connect4 = defineCommand({
  data: withOpponent('connect4', '4️⃣ Play Connect Four with another member'),
  category: 'Games',
  cooldownMs: 5_000,
  async execute(interaction) {
    const opponent = interaction.options.getUser('opponent', true);
    if (opponent.bot) return interaction.reply({ content: 'Pick a human opponent.', flags: MessageFlags.Ephemeral });
    const game = startConnect4(interaction, opponent);
    await sendAndTrack(interaction, game);
  },
});

const rps = defineCommand({
  data: new SlashCommandBuilder().setName('rps').setDescription('🪨 Rock, Paper, Scissors vs Nexus'),
  category: 'Games',
  async execute(interaction) {
    const game = rpsChoices();
    await sendAndTrack(interaction, game);
  },
});

const wordguess = defineCommand({
  data: new SlashCommandBuilder().setName('wordguess').setDescription('💭 Guess the hidden word'),
  category: 'Games',
  async execute(interaction) {
    const game = startWordGuess(interaction);
    await sendAndTrack(interaction, game);
  },
});

const trivia = defineCommand({
  data: new SlashCommandBuilder().setName('trivia').setDescription('❓ Answer a trivia question'),
  category: 'Games',
  async execute(interaction) {
    const game = startTrivia(interaction);
    await sendAndTrack(interaction, game);
  },
});

const eightball = defineCommand({
  data: new SlashCommandBuilder()
    .setName('8ball')
    .setDescription('🎱 Ask the magic 8-ball')
    .addStringOption((o) => o.setName('question').setDescription('Your question').setRequired(true).setMaxLength(200)),
  category: 'Games',
  cooldownMs: 2_000,
  async execute(interaction) {
    const answers = [
      'It is certain.', 'Without a doubt.', 'Yes — definitely.',
      'You may rely on it.', 'Most likely.', 'Outlook good.',
      'Signs point to yes.', 'Reply hazy, try again.', 'Ask again later.',
      'Cannot predict now.', 'Don\'t count on it.', 'My reply is no.',
      'Very doubtful.', 'Outlook not so good.', 'Certainly not.',
    ];
    const q = interaction.options.getString('question', true);
    const a = answers[Math.floor(Math.random() * answers.length)];
    return interaction.reply({ content: `🎱 **Q:** ${q}\n**A:** ${a}` });
  },
});

const td = defineCommand({
  data: new SlashCommandBuilder().setName('td').setDescription('🌝 Truth or Dare'),
  category: 'Games',
  async execute(interaction) {
    const game = startTruthOrDare(interaction);
    await sendAndTrack(interaction, game);
  },
});

export default [tictactoe, connect4, rps, wordguess, trivia, eightball, td];