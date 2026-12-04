
/**
 * Nexus — fun_cmds.js
 *
 * Animal commands, memes, jokes, roasts, compliments,
 * pickup lines, motivation, facts and colors.
 */

import {
  SlashCommandBuilder,
  EmbedBuilder,
  MessageFlags,
  PermissionsBitField,
} from 'discord.js';

import { defineCommand } from '../global_addons/command_manager.js';

import {
  fetchAnimalImage,
  fetchMeme,
  randomJoke,
  randomRoast,
  randomCompliment,
  randomPickupLine,
  randomMotivationalQuote,
  randomFact,
  randomHex,
  hexToRgb,
  colorGrid,
  getFunStats,
} from '../features/fun_media_feature.js';

import { canManageRole } from '../global_addons/permission_guard.js';
import { applyCooldown } from '../global_addons/cooldown_manager.js';

// ────────────────────────────────────────────────────────────
// ANIMAL COMMAND BUILDER
// ────────────────────────────────────────────────────────────

function buildAnimalCommand(kind, label, emoji) {
  return defineCommand({
    data: new SlashCommandBuilder()
      .setName(kind)
      .setDescription(`🖼️ Get a random ${label} picture`),

    category: 'Fun',
    cooldownMs: 3_000,

    async execute(interaction) {
      const url = await fetchAnimalImage(kind);

      if (!url) {
        return interaction.reply({
          content: `Couldn't fetch a ${label} image right now.`,
          flags: MessageFlags.Ephemeral,
        });
      }

      const embed = new EmbedBuilder()
        .setTitle(`${emoji} Random ${label}`)
        .setColor('#8B5CF6')
        .setImage(url)
        .setFooter({ text: 'Nexus Fun Media' });

      return interaction.reply({ embeds: [embed] });
    },
  });
}

// Existing animals
const dog = buildAnimalCommand('dog', 'dog', '🐶');
const cat = buildAnimalCommand('cat', 'cat', '🐱');
const fox = buildAnimalCommand('fox', 'fox', '🦊');
const panda = buildAnimalCommand('panda', 'panda', '🐼');
const bird = buildAnimalCommand('bird', 'bird', '🐦');

// New animals
const wolf = buildAnimalCommand('wolf', 'wolf', '🐺');
const rabbit = buildAnimalCommand('rabbit', 'rabbit', '🐰');
const duck = buildAnimalCommand('duck', 'duck', '🦆');
const koala = buildAnimalCommand('koala', 'koala', '🐨');
const kangaroo = buildAnimalCommand('kangaroo', 'kangaroo', '🦘');
const raccoon = buildAnimalCommand('raccoon', 'raccoon', '🦝');
const redpanda = buildAnimalCommand('redpanda', 'red panda', '🐾');

// ────────────────────────────────────────────────────────────
// MEME
// ────────────────────────────────────────────────────────────

const meme = defineCommand({
  data: new SlashCommandBuilder()
    .setName('meme')
    .setDescription('😂 Get a random meme'),

  category: 'Fun',
  cooldownMs: 5_000,

  async execute(interaction) {
    const d = await fetchMeme();

    if (!d) {
      return interaction.reply({
        content: 'Meme API unavailable right now.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const embed = new EmbedBuilder()
      .setTitle(d.title)
      .setColor('#8B5CF6')
      .setImage(d.url)
      .setFooter({ text: 'Nexus Fun Media' });

    return interaction.reply({ embeds: [embed] });
  },
});

// ────────────────────────────────────────────────────────────
// JOKES
// Required category option
// ────────────────────────────────────────────────────────────

const joke = defineCommand({
  data: new SlashCommandBuilder()
    .setName('joke')
    .setDescription('😂 Get a random joke')
    .addStringOption((o) =>
      o.setName('category')
        .setDescription('Choose your joke category')
        .setRequired(true)
        .addChoices(
          { name: 'All Jokes', value: 'all' },
          { name: 'Programming', value: 'programming' },
          { name: 'Gaming', value: 'gaming' },
          { name: 'School', value: 'school' },
          { name: 'General', value: 'general' },
          { name: 'Discord', value: 'discord' },
        )
    ),

  category: 'Fun',
  cooldownMs: 3_000,

  async execute(interaction) {
    const category = interaction.options.getString('category');

    const result = randomJoke(category);

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setTitle('😂 Nexus Joke')
          .setDescription(result)
          .setColor('#FACC15')
          .setFooter({
            text: `Category: ${category} • Nexus Fun Media`,
          }),
      ],
    });
  },
});

// ────────────────────────────────────────────────────────────
// ROAST
// ────────────────────────────────────────────────────────────

const roast = defineCommand({
  data: new SlashCommandBuilder()
    .setName('roast')
    .setDescription('😼 Playfully roast a user')
    .addUserOption((o) =>
      o.setName('user')
        .setDescription('Who to roast')
        .setRequired(false)
    ),

  category: 'Fun',
  cooldownMs: 3_000,

  async execute(interaction) {
    const target = interaction.options.getUser('user');

    const prefix = target ? `${target.username}, ` : '';

    return interaction.reply({
      content: `${prefix}${randomRoast()}`,
      allowedMentions: { parse: [] },
    });
  },
});

// ────────────────────────────────────────────────────────────
// COMPLIMENT
// ────────────────────────────────────────────────────────────

const compliment = defineCommand({
  data: new SlashCommandBuilder()
    .setName('compliment')
    .setDescription('💙 Compliment a user')
    .addUserOption((o) =>
      o.setName('user')
        .setDescription('Who to compliment')
        .setRequired(false)
    ),

  category: 'Fun',
  cooldownMs: 3_000,

  async execute(interaction) {
    const target = interaction.options.getUser('user') ?? interaction.user;

    return interaction.reply({
      content: `${target.username}, ${randomCompliment()}`,
      allowedMentions: { parse: [] },
    });
  },
});

// ────────────────────────────────────────────────────────────
// PICKUP LINE
// ────────────────────────────────────────────────────────────

const pickup = defineCommand({
  data: new SlashCommandBuilder()
    .setName('pickup')
    .setDescription('✨ Get a funny pickup line'),

  category: 'Fun',
  cooldownMs: 3_000,

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('✨ Nexus Pickup Line')
      .setDescription(randomPickupLine())
      .setColor('#EC4899')
      .setFooter({ text: 'Nexus Fun Media' });

    return interaction.reply({ embeds: [embed] });
  },
});

// ────────────────────────────────────────────────────────────
// MOTIVATION
// ────────────────────────────────────────────────────────────

const motivation = defineCommand({
  data: new SlashCommandBuilder()
    .setName('motivation')
    .setDescription('🌟 Get a motivational quote'),

  category: 'Fun',
  cooldownMs: 3_000,

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('🌟 Daily Motivation')
      .setDescription(randomMotivationalQuote())
      .setColor('#22C55E')
      .setFooter({ text: 'Keep moving forward • Nexus' });

    return interaction.reply({ embeds: [embed] });
  },
});

// ────────────────────────────────────────────────────────────
// RANDOM FACT
// ────────────────────────────────────────────────────────────

const fact = defineCommand({
  data: new SlashCommandBuilder()
    .setName('fact')
    .setDescription('🧠 Discover a random interesting fact'),

  category: 'Fun',
  cooldownMs: 3_000,

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('🧠 Did You Know?')
      .setDescription(randomFact())
      .setColor('#06B6D4')
      .setFooter({ text: 'Nexus Random Facts' });

    return interaction.reply({ embeds: [embed] });
  },
});

// ────────────────────────────────────────────────────────────
// FUN STATISTICS
// ────────────────────────────────────────────────────────────

const funstats = defineCommand({
  data: new SlashCommandBuilder()
    .setName('funstats')
    .setDescription('📊 View Nexus Fun Library statistics'),

  category: 'Fun',
  cooldownMs: 5_000,

  async execute(interaction) {
    const stats = getFunStats();

    const embed = new EmbedBuilder()
      .setTitle('📊 Nexus Fun Library')
      .setDescription('Available content in the Nexus Fun System.')
      .addFields(
        { name: '😂 Jokes', value: `${stats.jokes}`, inline: true },
        { name: '😼 Roasts', value: `${stats.roasts}`, inline: true },
        { name: '💙 Compliments', value: `${stats.compliments}`, inline: true },
        { name: '✨ Pickup Lines', value: `${stats.pickupLines}`, inline: true },
        { name: '🌟 Motivation', value: `${stats.motivationalQuotes}`, inline: true },
        { name: '🧠 Facts', value: `${stats.facts}`, inline: true },
        { name: '📚 Riddles', value: `${stats.riddles}`, inline: true },
        { name: '🎮 Trivia', value: `${stats.trivia}`, inline: true },
        { name: '📦 Total', value: `${stats.total}`, inline: true },
      )
      .setColor('#8B5CF6')
      .setFooter({ text: 'Nexus Fun Media' });

    return interaction.reply({
      embeds: [embed],
      flags: MessageFlags.Ephemeral,
    });
  },
});

// ────────────────────────────────────────────────────────────
// COLORS
// ────────────────────────────────────────────────────────────

const color = defineCommand({
  data: new SlashCommandBuilder()
    .setName('color')
    .setDescription('🎨 Generate a random color'),

  category: 'Fun',

  async execute(interaction) {
    const hex = randomHex();
    const { r, g, b } = hexToRgb(hex);

    const embed = new EmbedBuilder()
      .setTitle(`Random Color: ${hex}`)
      .setDescription(`RGB (${r}, ${g}, ${b})`)
      .setColor(hex);

    return interaction.reply({ embeds: [embed] });
  },
});

const colorrole = defineCommand({
  data: new SlashCommandBuilder()
    .setName('colorrole')
    .setDescription('🖌️ Create or assign yourself a color role')
    .addStringOption((o) =>
      o.setName('hex')
        .setDescription('Hex color like #8B5CF6')
        .setRequired(false)
    ),

  category: 'Fun',

  async execute(interaction) {
    const bot = interaction.guild.members.me;

    if (!bot?.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
      return interaction.reply({
        content: 'Nexus lacks Manage Roles.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const cd = applyCooldown(
      `colorrole:${interaction.guildId}:${interaction.user.id}`,
      30_000
    );

    if (!cd.applied) {
      return interaction.reply({
        content: 'Wait a moment before trying again.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const input = interaction.options.getString('hex');

    const hex = input
      ? (input.startsWith('#') ? input : `#${input}`)
      : randomHex();

    if (!/^#[0-9a-f]{6}$/i.test(hex)) {
      return interaction.reply({
        content: 'Invalid hex color.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const roleName = `color-${interaction.user.id.slice(-4)}`;

    let role = interaction.guild.roles.cache.find(
      (r) => r.name === roleName && r.members.has(interaction.user.id)
    );

    if (!role) {
      if (!canManageRole(
        interaction.guild,
        bot,
        interaction.guild.roles.everyone
      )) {
        return interaction.reply({
          content: 'Nexus cannot create the color role (hierarchy).',
          flags: MessageFlags.Ephemeral,
        });
      }

      role = await interaction.guild.roles.create({
        name: roleName,
        color: hex,
        reason: 'Custom color role',
        permissions: [],
      }).catch(() => null);

      if (!role) {
        return interaction.reply({
          content: 'Could not create role.',
          flags: MessageFlags.Ephemeral,
        });
      }

      await interaction.member.roles.add(role, 'Color role').catch(() => {});
    } else {
      await role.setColor(hex, 'Color role update').catch(() => {});
    }

    return interaction.reply({
      content: `Your color role is now **${hex}**.`,
      flags: MessageFlags.Ephemeral,
    });
  },
});

const colorgrid = defineCommand({
  data: new SlashCommandBuilder()
    .setName('colorgrid')
    .setDescription('🏳️‍🌈 Show a random emoji color palette'),

  category: 'Fun',

  async execute(interaction) {
    return interaction.reply(colorGrid());
  },
});

// ────────────────────────────────────────────────────────────
// EXPORT
// ────────────────────────────────────────────────────────────

export default [
  dog, cat, fox, panda, bird,
  wolf, rabbit, duck, koala, kangaroo, raccoon, redpanda,
  meme, joke, roast, compliment,
  pickup, motivation, fact, funstats,
  color, colorrole, colorgrid,
];
