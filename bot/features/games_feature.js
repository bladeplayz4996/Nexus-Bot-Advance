/**
 * Nexus — games_feature.js
 *
 * Interactive mini-games. Every public `start*` returns a message payload
 * with the appropriate components. Button clicks route through handleButton.
 *
 * Games: tictactoe, connect4, rps, wordguess, trivia, td (truth or dare).
 */

import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { createSession, getSession, setMessageId, updateSession, endSession } from './game_session_feature.js';
import { logger } from '../global_addons/error_logger.js';

// ════════════════════════════════════════════════════════════
// Tic-Tac-Toe
// ════════════════════════════════════════════════════════════

const TTT_EMOJI = { x: '❌', o: '⭕', empty: '⬜' };

function tttBoard(state) {
  const rows = [];
  for (let r = 0; r < 3; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 3; c++) {
      const i = r * 3 + c;
      const cell = state.board[i];
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`game:ttt:${state.sessionId}:${i}`)
          .setLabel(cell === 'empty' ? ' ' : cell.toUpperCase())
          .setEmoji(TTT_EMOJI[cell])
          .setStyle(cell === 'empty' ? ButtonStyle.Secondary : ButtonStyle.Primary)
          .setDisabled(cell !== 'empty' || !!state.winner),
      );
    }
    rows.push(row);
  }
  return rows;
}

function tttCheckWinner(board) {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] !== 'empty' && board[a] === board[b] && board[b] === board[c]) return board[a];
  }
  return board.every((c) => c !== 'empty') ? 'tie' : null;
}

export function startTicTacToe(interaction, opponent) {
  const players = [interaction.user.id, opponent.id];
  const sessionId = createSession({
    type: 'ttt',
    guildId: interaction.guildId,
    channelId: interaction.channelId,
    players,
    state: {
      board: Array(9).fill('empty'),
      turn: 0, // index into players
      winner: null,
    },
  });
  const state = { sessionId, ...getSession(sessionId).state };
  return {
    sessionId,
    payload: {
      content: `<@${players[0]}> vs <@${players[1]}> — <@${players[0]}>'s turn`,
      embeds: [
        new EmbedBuilder()
          .setTitle('Tic-Tac-Toe')
          .setDescription(`❌ = <@${players[0]}>\n⭕ = <@${players[1]}>`)
          .setColor('#8B5CF6'),
      ],
      components: tttBoard(state),
    },
  };
}

// ════════════════════════════════════════════════════════════
// Connect Four
// ════════════════════════════════════════════════════════════

function c4Render(state) {
  const header = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣'];
  const lines = [header.join(' ')];
  for (let r = 0; r < 6; r++) {
    lines.push(
      state.grid[r]
        .map((c) => (c === 'x' ? '🔴' : c === 'o' ? '🟡' : '⚫'))
        .join(''),
    );
  }
  const row = new ActionRowBuilder();
  for (let c = 0; c < 7; c++) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`game:c4:${state.sessionId}:${c}`)
        .setLabel(String(c + 1))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!!state.winner || state.grid[0][c] !== 'empty'),
    );
  }
  return { description: '```\n' + lines.join('\n') + '\n```', components: [row] };
}

function c4Drop(grid, col, marker) {
  for (let r = 5; r >= 0; r--) {
    if (grid[r][col] === 'empty') {
      grid[r][col] = marker;
      return r;
    }
  }
  return -1;
}

function c4CheckWinner(grid) {
  const check = (r, c, dr, dc, m) => {
    for (let i = 0; i < 4; i++) {
      const nr = r + dr * i;
      const nc = c + dc * i;
      if (nr < 0 || nr > 5 || nc < 0 || nc > 6) return false;
      if (grid[nr][nc] !== m) return false;
    }
    return true;
  };
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 7; c++) {
      const m = grid[r][c];
      if (m === 'empty') continue;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        if (check(r, c, dr, dc, m)) return m;
      }
    }
  }
  return grid.every((row) => row.every((c) => c !== 'empty')) ? 'tie' : null;
}

export function startConnect4(interaction, opponent) {
  const players = [interaction.user.id, opponent.id];
  const sessionId = createSession({
    type: 'c4',
    guildId: interaction.guildId,
    channelId: interaction.channelId,
    players,
    state: {
      grid: Array.from({ length: 6 }, () => Array(7).fill('empty')),
      turn: 0,
      winner: null,
    },
  });
  const state = { sessionId, ...getSession(sessionId).state };
  const view = c4Render(state);
  return {
    sessionId,
    payload: {
      content: `<@${players[0]}> (🔴) vs <@${players[1]}> (🟡) — <@${players[0]}>'s turn`,
      embeds: [new EmbedBuilder().setTitle('Connect Four').setDescription(view.description).setColor('#8B5CF6')],
      components: view.components,
    },
  };
}

// ════════════════════════════════════════════════════════════
// Rock Paper Scissors
// ════════════════════════════════════════════════════════════

const RPS_EMOJI = { rock: '🪨', paper: '📄', scissors: '✂️' };

export function rpsChoices() {
  const sessionId = createSession({
    type: 'rps',
    guildId: null,
    channelId: null,
    players: [],
    state: { picks: {} },
  });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`game:rps:${sessionId}:rock`).setEmoji('🪨').setLabel('Rock').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`game:rps:${sessionId}:paper`).setEmoji('📄').setLabel('Paper').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`game:rps:${sessionId}:scissors`).setEmoji('✂️').setLabel('Scissors').setStyle(ButtonStyle.Secondary),
  );
  return {
    sessionId,
    payload: {
      content: 'Choose your move:',
      embeds: [new EmbedBuilder().setTitle('Rock, Paper, Scissors').setColor('#8B5CF6')],
      components: [row],
    },
  };
}

function rpsOutcome(a, b) {
  if (a === b) return 'tie';
  const wins = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
  return wins[a] === b ? 'win' : 'lose';
}

// ════════════════════════════════════════════════════════════
// Word Guess
// ════════════════════════════════════════════════════════════

const WORD_BANK = [
  'hello', 'world', 'apple', 'bread', 'cloud', 'dance', 'eagle', 'flame',
  'grape', 'heart', 'image', 'jolly', 'knife', 'lemon', 'magic', 'noble',
  'ocean', 'paint', 'queen', 'radio', 'stone', 'tiger', 'ultra', 'video',
  'water', 'xenon', 'yield', 'zebra', 'amber', 'crisp',
];

function wgRender(state) {
  const wordView = state.word
    .split('')
    .map((c) => (state.guessedLetters.includes(c) ? c.toUpperCase() : '_'))
    .join(' ');
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`game:wg:${state.sessionId}:letter`).setLabel('Guess Letter').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`game:wg:${state.sessionId}:word`).setLabel('Guess Word').setStyle(ButtonStyle.Secondary),
  );
  return {
    content: `**Word:** ${wordView}\n**Guessed:** ${state.guessedLetters.join(' ').toUpperCase() || '_(none)_'}\n**Lives:** ${state.lives}`,
    components: [row],
  };
}

export function startWordGuess(interaction) {
  const word = WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)];
  const sessionId = createSession({
    type: 'wg',
    guildId: interaction.guildId,
    channelId: interaction.channelId,
    players: [interaction.user.id],
    state: { word, guessedLetters: [], lives: 6, done: false, winner: false },
  });
  const state = { sessionId, ...getSession(sessionId).state };
  const view = wgRender(state);
  return {
    sessionId,
    payload: {
      content: view.content,
      embeds: [new EmbedBuilder().setTitle('Word Guess').setDescription(`A ${word.length}-letter word.`).setColor('#8B5CF6')],
      components: view.components,
    },
  };
}

// ════════════════════════════════════════════════════════════
// Trivia
// ════════════════════════════════════════════════════════════

const TRIVIA_QUESTIONS = [
  { q: 'Which planet is known as the Red Planet?', opts: ['Venus', 'Mars', 'Jupiter', 'Mercury'], a: 1 },
  { q: 'What is the largest ocean on Earth?', opts: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], a: 2 },
  { q: 'How many bones does an adult human have?', opts: ['186', '206', '246', '196'], a: 1 },
  { q: 'Which language runs in a browser?', opts: ['Python', 'Java', 'JavaScript', 'C++'], a: 2 },
  { q: 'What year did World War II end?', opts: ['1943', '1944', '1945', '1946'], a: 2 },
  { q: 'What is the chemical symbol for gold?', opts: ['Au', 'Ag', 'Gd', 'Go'], a: 0 },
  { q: 'Who wrote "Hamlet"?', opts: ['Dickens', 'Shakespeare', 'Austen', 'Twain'], a: 1 },
  { q: 'What is 12 × 12?', opts: ['124', '144', '154', '164'], a: 1 },
  { q: 'Largest desert in the world?', opts: ['Sahara', 'Gobi', 'Antarctic', 'Mojave'], a: 2 },
  { q: 'First computer bug was what?', opts: ['Moth', 'Beetle', 'Ant', 'Fly'], a: 0 },
];

export function getTriviaQuestionCount() { return TRIVIA_QUESTIONS.length; }

export function startTrivia(interaction) {
  const q = TRIVIA_QUESTIONS[Math.floor(Math.random() * TRIVIA_QUESTIONS.length)];
  const sessionId = createSession({
    type: 'trivia',
    guildId: interaction.guildId,
    channelId: interaction.channelId,
    players: [interaction.user.id],
    state: { correctIndex: q.a, done: false },
  });
  const row = new ActionRowBuilder().addComponents(
    q.opts.map((label, i) =>
      new ButtonBuilder()
        .setCustomId(`game:trivia:${sessionId}:${i}`)
        .setLabel(label.slice(0, 80))
        .setStyle(ButtonStyle.Secondary),
    ),
  );
  return {
    sessionId,
    payload: {
      content: q.q,
      embeds: [new EmbedBuilder().setTitle('Trivia').setColor('#8B5CF6')],
      components: [row],
    },
  };
}

// ════════════════════════════════════════════════════════════
// Truth or Dare (td)
// ════════════════════════════════════════════════════════════

const TRUTHS = [
  'What is your most embarrassing memory?',
  'What is a secret you have never told anyone?',
  'What is your biggest fear?',
  'What is the worst gift you have ever received?',
  'Have you ever pretended to like a gift you hated?',
];

const DARES = [
  'Say the alphabet backwards in the next message.',
  'Send a selfie with a funny face.',
  'Type your next 5 messages in all caps.',
  'Compliment the person above you.',
  'Change your nickname to "Nexus Test" for 5 minutes.',
];

export function startTruthOrDare(interaction) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('game:td:truth').setLabel('Truth').setEmoji('🤔').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('game:td:dare').setLabel('Dare').setEmoji('😈').setStyle(ButtonStyle.Danger),
  );
  return {
    sessionId: null,
    payload: {
      content: 'Truth or dare?',
      embeds: [new EmbedBuilder().setTitle('Truth or Dare').setColor('#8B5CF6')],
      components: [row],
    },
  };
}

// ════════════════════════════════════════════════════════════
// Button dispatcher
// ════════════════════════════════════════════════════════════

async function tttClick(interaction, session, pos) {
  const state = session.state;
  if (state.winner) return interaction.reply({ content: 'Game already ended.', ephemeral: true });
  if (interaction.user.id !== session.players[state.turn]) {
    return interaction.reply({ content: `It's not your turn.`, ephemeral: true });
  }
  if (state.board[pos] !== 'empty') {
    return interaction.reply({ content: 'That spot is taken.', ephemeral: true });
  }

  const marker = state.turn === 0 ? 'x' : 'o';
  state.board[pos] = marker;
  const winner = tttCheckWinner(state.board);
  if (winner) {
    state.winner = winner;
    endSession(session.id);
    const label = winner === 'tie' ? 'Tie game!' : `<@${session.players[state.turn]}> wins!`;
    return interaction.update({
      content: label,
      components: tttBoard({ sessionId: session.id, ...state }),
    });
  }
  state.turn = (state.turn + 1) % 2;
  return interaction.update({
    content: `<@${session.players[state.turn]}>'s turn`,
    components: tttBoard({ sessionId: session.id, ...state }),
  });
}

async function c4Click(interaction, session, col) {
  const state = session.state;
  if (state.winner) return interaction.reply({ content: 'Game already ended.', ephemeral: true });
  if (interaction.user.id !== session.players[state.turn]) {
    return interaction.reply({ content: `It's not your turn.`, ephemeral: true });
  }
  const marker = state.turn === 0 ? 'x' : 'o';
  const row = c4Drop(state.grid, col, marker);
  if (row < 0) return interaction.reply({ content: 'Column is full.', ephemeral: true });

  const winner = c4CheckWinner(state.grid);
  if (winner) {
    state.winner = winner;
    endSession(session.id);
    const label = winner === 'tie' ? 'Tie game!' : `<@${session.players[state.turn]}> wins!`;
    const view = c4Render({ sessionId: session.id, ...state });
    return interaction.update({ content: label, components: view.components });
  }
  state.turn = (state.turn + 1) % 2;
  const view = c4Render({ sessionId: session.id, ...state });
  return interaction.update({
    content: `<@${session.players[state.turn]}>'s turn`,
    components: view.components,
  });
}

async function rpsClick(interaction, session, choice) {
  if (session.state.result) return interaction.reply({ content: 'Game already ended.', ephemeral: true });
  const userChoice = choice;
  const botChoice = ['rock', 'paper', 'scissors'][Math.floor(Math.random() * 3)];
  const outcome = rpsOutcome(userChoice, botChoice);
  session.state.result = outcome;
  endSession(session.id);

  const label =
    outcome === 'win' ? '🎉 You win!' : outcome === 'lose' ? '😢 You lose.' : '🤝 Tie.';
  return interaction.update({
    content: `You: ${RPS_EMOJI[userChoice]} — Nexus: ${RPS_EMOJI[botChoice]}\n${label}`,
    components: [],
  });
}

async function wgModal(interaction, session, mode) {
  const modal = new ModalBuilder()
    .setCustomId(`game:wgmodal:${session.id}:${mode}`)
    .setTitle(mode === 'word' ? 'Guess the whole word' : 'Guess a letter');
  const input = new TextInputBuilder()
    .setCustomId('guess')
    .setLabel(mode === 'word' ? 'Word' : 'Letter')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(mode === 'word' ? 20 : 1);
  modal.addComponents(new ActionRowBuilder().addComponents(input));
  return interaction.showModal(modal);
}

async function wgSubmit(interaction, session, mode) {
  if (!session || session.state.done) {
    return interaction.reply({ content: 'Game already ended.', ephemeral: true });
  }
  const guess = (interaction.fields.getTextInputValue('guess') ?? '').toLowerCase().trim();
  const state = session.state;

  if (mode === 'word') {
    if (guess === state.word) {
      state.done = true;
      state.winner = true;
      endSession(session.id);
      return interaction.reply({ content: `🎉 Correct! The word was **${state.word}**.` });
    }
    state.lives -= 1;
  } else {
    if (!/^[a-z]$/.test(guess)) {
      return interaction.reply({ content: 'Enter a single letter.', ephemeral: true });
    }
    if (state.guessedLetters.includes(guess)) {
      return interaction.reply({ content: 'Already guessed that letter.', ephemeral: true });
    }
    state.guessedLetters.push(guess);
    if (!state.word.includes(guess)) state.lives -= 1;
    if (state.word.split('').every((c) => state.guessedLetters.includes(c))) {
      state.done = true;
      state.winner = true;
      endSession(session.id);
      return interaction.reply({ content: `🎉 You guessed it: **${state.word}**!` });
    }
  }

  if (state.lives <= 0) {
    state.done = true;
    endSession(session.id);
    return interaction.reply({ content: `💀 Out of lives. The word was **${state.word}**.` });
  }

  const view = wgRender({ sessionId: session.id, ...state });
  return interaction.reply({ content: view.content, components: view.components });
}

async function triviaClick(interaction, session, index) {
  if (session.state.done) return interaction.reply({ content: 'Trivia already answered.', ephemeral: true });
  session.state.done = true;
  endSession(session.id);
  const correct = Number(index) === session.state.correctIndex;
  return interaction.update({
    content: correct ? '✅ Correct!' : '❌ Wrong.',
    components: [],
  });
}

async function tdClick(interaction, choice) {
  const pool = choice === 'truth' ? TRUTHS : DARES;
  const prompt = pool[Math.floor(Math.random() * pool.length)];
  return interaction.reply({ content: `**${choice === 'truth' ? 'Truth' : 'Dare'}:** ${prompt}` });
}

// ════════════════════════════════════════════════════════════
// Button + Modal dispatch entry points
// ════════════════════════════════════════════════════════════

export async function handleButton(interaction, parts) {
  const [gameType, idOrAction, arg] = parts;

  if (gameType === 'td') {
    await tdClick(interaction, idOrAction);
    return true;
  }

  const session = getSession(idOrAction);
  if (!session) {
    await interaction.reply({ content: 'Game has ended or expired.', ephemeral: true });
    return true;
  }

  switch (gameType) {
    case 'ttt': await tttClick(interaction, session, Number(arg)); return true;
    case 'c4': await c4Click(interaction, session, Number(arg)); return true;
    case 'rps': await rpsClick(interaction, session, arg); return true;
    case 'trivia': await triviaClick(interaction, session, arg); return true;
    case 'wg':
      if (arg === 'letter' || arg === 'word') {
        await wgModal(interaction, session, arg);
        return true;
      }
      return false;
    default:
      return false;
  }
}

export async function handleModal(interaction, parts) {
  const [action, sessionId, mode] = parts;
  if (action !== 'wgmodal') return false;
  const session = getSession(sessionId);
  if (!session) {
    await interaction.reply({ content: 'Game expired.', ephemeral: true });
    return true;
  }
  await wgSubmit(interaction, session, mode);
  return true;
}