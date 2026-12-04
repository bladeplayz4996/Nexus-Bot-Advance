
/**
 * Nexus - fun_social_cmds.js
 * Social, creative and entertainment commands.
 */

import {
  SlashCommandBuilder,
  EmbedBuilder,
  MessageFlags,
} from 'discord.js';

import { defineCommand } from '../global_addons/command_manager.js';

import {
  randomAura,
  generateNickname,
  randomCaption,
  randomQuote,
  randomVibe,
  vibeScore,
  shipScore,
  getShipMessage,
  fancyText,
  emojify,
  randomAscii,
  dailyFact,
  getSocialFunStats,
} from '../features/fun_social_feature.js';

// AURA
const aura = defineCommand({
  data: new SlashCommandBuilder()
    .setName('aura')
    .setDescription('✨ Discover your random aura'),

  category: 'Fun',
  cooldownMs: 3000,

  async execute(interaction) {
    const result = randomAura();

    const embed = new EmbedBuilder()
      .setTitle(`${result.name} ✨`)
      .setDescription(result.description)
      .setColor(result.color)
      .setFooter({ text: `Requested by ${interaction.user.username}` });

    return interaction.reply({ embeds: [embed] });
  },
});

// SHIP
const ship = defineCommand({
  data: new SlashCommandBuilder()
    .setName('ship')
    .setDescription('💞 Calculate a fun compatibility score')
    .addUserOption(option =>
      option.setName('user1')
        .setDescription('First user')
        .setRequired(true)
    )
    .addUserOption(option =>
      option.setName('user2')
        .setDescription('Second user')
        .setRequired(true)
    ),

  category: 'Fun',
  cooldownMs: 5000,

  async execute(interaction) {
    const user1 = interaction.options.getUser('user1');
    const user2 = interaction.options.getUser('user2');

    const score = shipScore(user1.id, user2.id);
    const filled = Math.round(score / 10);
    const bar = '❤️'.repeat(filled) + '🖤'.repeat(10 - filled);

    const embed = new EmbedBuilder()
      .setTitle('💞 Duo Compatibility')
      .setDescription(
        `${user1} + ${user2}\n\n${bar}\n**${score}% compatibility**\n\n${getShipMessage(score)}`
      )
      .setColor('#EC4899')
      .setFooter({ text: 'Just for fun — not a real compatibility test!' });

    return interaction.reply({ embeds: [embed] });
  },
});

// VIBECHECK
const vibecheck = defineCommand({
  data: new SlashCommandBuilder()
    .setName('vibecheck')
    .setDescription('⚡ Check your random vibe score')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('Choose someone to check')
        .setRequired(false)
    ),

  category: 'Fun',
  cooldownMs: 3000,

  async execute(interaction) {
    const target = interaction.options.getUser('user') ?? interaction.user;
    const score = vibeScore();
    const vibe = randomVibe();

    const embed = new EmbedBuilder()
      .setTitle('⚡ Vibe Check')
      .setDescription(
        `${target}\n\n**Vibe score: ${score}/100**\n\n${vibe}`
      )
      .setColor('#06B6D4');

    return interaction.reply({ embeds: [embed] });
  },
});

// NICKNAME
const nickname = defineCommand({
  data: new SlashCommandBuilder()
    .setName('nickname')
    .setDescription('🏷️ Generate a random nickname')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('Whose nickname should be generated?')
        .setRequired(false)
    ),

  category: 'Fun',
  cooldownMs: 3000,

  async execute(interaction) {
    const target = interaction.options.getUser('user') ?? interaction.user;
    const result = generateNickname(target.username);

    return interaction.reply({
      content: `🏷️ ${target}'s new nickname: **${result}**`,
    });
  },
});

// CAPTION
const caption = defineCommand({
  data: new SlashCommandBuilder()
    .setName('caption')
    .setDescription('📸 Generate a random caption'),

  category: 'Fun',
  cooldownMs: 3000,

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('📸 Random Caption')
      .setDescription(`"${randomCaption()}"`)
      .setColor('#8B5CF6');

    return interaction.reply({ embeds: [embed] });
  },
});

// QUOTE
const quote = defineCommand({
  data: new SlashCommandBuilder()
    .setName('quote')
    .setDescription('💭 Get a random inspirational quote'),

  category: 'Fun',
  cooldownMs: 3000,

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('💭 Quote of the Moment')
      .setDescription(`"${randomQuote()}"`)
      .setColor('#F59E0B')
      .setFooter({ text: 'Nexus • Keep moving forward' });

    return interaction.reply({ embeds: [embed] });
  },
});

// FANCY TEXT
const fancytext = defineCommand({
  data: new SlashCommandBuilder()
    .setName('fancytext')
    .setDescription('🔤 Convert text into fancy characters')
    .addStringOption(option =>
      option.setName('text')
        .setDescription('Text to convert')
        .setMaxLength(100)
        .setRequired(true)
    ),

  category: 'Fun',
  cooldownMs: 3000,

  async execute(interaction) {
    const input = interaction.options.getString('text');
    const result = fancyText(input);

    return interaction.reply({
      content: result,
      allowedMentions: { parse: [] },
    });
  },
});

// EMOJIFY
const emojifyCommand = defineCommand({
  data: new SlashCommandBuilder()
    .setName('emojify')
    .setDescription('🔠 Convert text into emoji letters')
    .addStringOption(option =>
      option.setName('text')
        .setDescription('Text to convert')
        .setMaxLength(40)
        .setRequired(true)
    ),

  category: 'Fun',
  cooldownMs: 3000,

  async execute(interaction) {
    const input = interaction.options.getString('text');
    const result = emojify(input);

    if (result.length > 1900) {
      return interaction.reply({
        content: 'That text is too long to convert.',
        flags: MessageFlags.Ephemeral,
      });
    }

    return interaction.reply({
      content: result,
      allowedMentions: { parse: [] },
    });
  },
});

// ASCII
const ascii = defineCommand({
  data: new SlashCommandBuilder()
    .setName('ascii')
    .setDescription('🎨 Show random ASCII art'),

  category: 'Fun',
  cooldownMs: 3000,

  async execute(interaction) {
    return interaction.reply({
      content: `\`\`\`\n${randomAscii()}\n\`\`\``,
    });
  },
});

// DAILY FACT
const dailyfact = defineCommand({
  data: new SlashCommandBuilder()
    .setName('dailyfact')
    .setDescription('🧠 Discover the daily interesting fact'),

  category: 'Fun',
  cooldownMs: 5000,

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('🧠 Nexus Daily Fact')
      .setDescription(dailyFact())
      .setColor('#10B981')
      .setFooter({ text: 'A new fact every day!' });

    return interaction.reply({ embeds: [embed] });
  },
});

// SOCIAL FUN STATS
const socialfunstats = defineCommand({
  data: new SlashCommandBuilder()
    .setName('socialfunstats')
    .setDescription('📊 View Nexus social fun statistics'),

  category: 'Fun',
  cooldownMs: 5000,

  async execute(interaction) {
    const stats = getSocialFunStats();

    const embed = new EmbedBuilder()
      .setTitle('📊 Nexus Social Fun Stats')
      .addFields(
        { name: '✨ Auras', value: `${stats.auras}`, inline: true },
        { name: '🏷️ Nickname combinations', value: `${stats.nicknames}`, inline: true },
        { name: '📸 Captions', value: `${stats.captions}`, inline: true },
        { name: '💭 Quotes', value: `${stats.quotes}`, inline: true },
        { name: '🧠 Facts', value: `${stats.facts}`, inline: true },
        { name: '⚡ Vibe results', value: `${stats.vibes}`, inline: true },
        { name: '🎨 ASCII art', value: `${stats.asciiArt}`, inline: true },
      )
      .setColor('#5865F2')
      .setFooter({ text: 'Nexus • Social Entertainment' });

    return interaction.reply({ embeds: [embed] });
  },
});

export default [
  aura,
  ship,
  vibecheck,
  nickname,
  caption,
  quote,
  fancytext,
  emojifyCommand,
  ascii,
  dailyfact,
  socialfunstats,
];
