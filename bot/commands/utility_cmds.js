import {
  SlashCommandBuilder,
  EmbedBuilder,
  ChannelType,
} from 'discord.js';
import { setAfk } from '../features/afk_feature.js';

// -------- /serverinfo --------
const serverinfo = {
  data: new SlashCommandBuilder()
    .setName('serverinfo')
    .setDescription('🔰 Display detailed information about this server.'),
  async execute(interaction) {
    const g = interaction.guild;
    await g.fetch();

    const owner = await g.fetchOwner().catch(() => null);
    const channels = g.channels.cache;
    const textChannels = channels.filter((c) => c.type === ChannelType.GuildText).size;
    const voiceChannels = channels.filter((c) => c.type === ChannelType.GuildVoice).size;
    const categories = channels.filter((c) => c.type === ChannelType.GuildCategory).size;
    const roles = g.roles.cache.size;
    const emojis = g.emojis.cache.size;
    const stickers = g.stickers.cache.size;

    const createdTs = Math.floor(g.createdTimestamp / 1000);
    const embed = new EmbedBuilder()
      .setColor(0x8b5cf6)
      .setTitle(g.name)
      .setThumbnail(g.iconURL({ size: 512 }) || null)
      .addFields(
        { name: '🆔 Server ID', value: `\`${g.id}\``, inline: true },
        { name: '👑 Owner', value: owner ? `${owner.user.tag}` : 'Unknown', inline: true },
        {
          name: '📅 Created',
          value: `<t:${createdTs}:D> (<t:${createdTs}:R>)`,
          inline: true,
        },
        { name: '👥 Members', value: `Total: **${g.memberCount}**`, inline: true },
        {
          name: '💬 Channels',
          value: `Text: **${textChannels}** | Voice: **${voiceChannels}** | Cats: **${categories}**`,
          inline: false,
        },
        {
          name: '🎭 Roles / Emojis / Stickers',
          value: `${roles} / ${emojis} / ${stickers}`,
          inline: false,
        },
        {
          name: '🚀 Boosts',
          value: `Level **${g.premiumTier}** — ${g.premiumSubscriptionCount || 0} boost(s)`,
          inline: true,
        },
        { name: '🔒 Verification', value: `${g.verificationLevel}`, inline: true }
      )
      .setFooter({ text: `Nexus • Requested by ${interaction.user.tag}` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};

// -------- /userinfo --------
const userinfo = {
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('👤 Display information about a member.')
    .addUserOption((o) =>
      o.setName('user').setDescription('Member to inspect (defaults to you)').setRequired(false)
    ),
  async execute(interaction) {
    const targetUser = interaction.options.getUser('user') || interaction.user;
    const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

    const embed = new EmbedBuilder()
      .setColor(member?.displayColor || 0x8b5cf6)
      .setTitle(`👤 ${targetUser.tag}`)
      .setThumbnail(targetUser.displayAvatarURL({ size: 512 }))
      .addFields(
        { name: '🆔 User ID', value: `\`${targetUser.id}\``, inline: true },
        {
          name: '📅 Account Created',
          value: `<t:${Math.floor(targetUser.createdTimestamp / 1000)}:D>`,
          inline: true,
        },
        { name: '🤖 Bot', value: targetUser.bot ? 'Yes' : 'No', inline: true }
      );

    if (member) {
      const roles = member.roles.cache
        .filter((r) => r.id !== interaction.guild.id)
        .sort((a, b) => b.position - a.position)
        .map((r) => `<@&${r.id}>`)
        .slice(0, 15);

      embed.addFields(
        {
          name: '📅 Joined Server',
          value: `<t:${Math.floor(member.joinedTimestamp / 1000)}:D>`,
          inline: true,
        },
        {
          name: `🎭 Roles (${roles.length})`,
          value: roles.length ? roles.join(', ') : 'None',
          inline: false,
        }
      );
      if (member.nickname)
        embed.addFields({ name: '📛 Nickname', value: member.nickname, inline: true });
    }

    embed.setFooter({ text: 'Nexus' }).setTimestamp();
    await interaction.reply({ embeds: [embed] });
  },
};

// -------- /avatar --------
const avatar = {
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription("🌠 Show a user's avatar at full resolution.")
    .addUserOption((o) =>
      o.setName('user').setDescription('User (defaults to you)').setRequired(false)
    ),
  async execute(interaction) {
    const u = interaction.options.getUser('user') || interaction.user;
    const embed = new EmbedBuilder()
      .setColor(0x8b5cf6)
      .setTitle(`🖼️ ${u.tag}`)
      .setImage(u.displayAvatarURL({ size: 1024, extension: 'png' }))
      .addFields({
        name: 'Downloads',
        value: `[PNG](${u.displayAvatarURL({
          size: 1024,
          extension: 'png',
        })}) • [JPG](${u.displayAvatarURL({
          size: 1024,
          extension: 'jpg',
        })}) • [WEBP](${u.displayAvatarURL({ size: 1024, extension: 'webp' })})`,
        inline: false,
      })
      .setFooter({ text: 'Nexus' });
    await interaction.reply({ embeds: [embed] });
  },
};

// -------- /banner --------
const banner = {
  data: new SlashCommandBuilder()
    .setName('banner')
    .setDescription("🏞️ Show a user's profile banner (if any).")
    .addUserOption((o) =>
      o.setName('user').setDescription('User (defaults to you)').setRequired(false)
    ),
  async execute(interaction) {
    const u = interaction.options.getUser('user') || interaction.user;
    const fetched = await interaction.client.users
      .fetch(u.id, { force: true })
      .catch(() => u);
    const url = fetched.bannerURL({ size: 1024 });

    if (!url) {
      return interaction.reply({
        content: `**${fetched.tag}** does not have a profile banner set.`,
        ephemeral: true,
      });
    }

    const embed = new EmbedBuilder()
      .setColor(0x8b5cf6)
      .setTitle(`🎨 ${fetched.tag}'s banner`)
      .setImage(url)
      .setFooter({ text: 'Nexus' });
    await interaction.reply({ embeds: [embed] });
  },
};

// -------- /roleinfo --------
const roleinfo = {
  data: new SlashCommandBuilder()
    .setName('roleinfo')
    .setDescription('❗ Show information about a role.')
    .addRoleOption((o) =>
      o.setName('role').setDescription('Role to inspect').setRequired(true)
    ),
  async execute(interaction) {
    const r = interaction.options.getRole('role');
    const members = r.members?.size ?? 0;
    const perms = r.permissions
      .toArray()
      .slice(0, 20)
      .map((p) => `\`${p}\``)
      .join(', ');

    const embed = new EmbedBuilder()
      .setColor(r.color || 0x8b5cf6)
      .setTitle(`🎭 ${r.name}`)
      .addFields(
        { name: '🆔 ID', value: `\`${r.id}\``, inline: true },
        { name: '🎨 Color', value: r.hexColor, inline: true },
        { name: '👥 Members', value: String(members), inline: true },
        { name: '📊 Position', value: String(r.position), inline: true },
        { name: '🔔 Mentionable', value: r.mentionable ? 'Yes' : 'No', inline: true },
        { name: '🎯 Hoisted', value: r.hoist ? 'Yes' : 'No', inline: true },
        { name: '🛡️ Managed', value: r.managed ? 'Yes' : 'No', inline: true },
        {
          name: '📅 Created',
          value: `<t:${Math.floor(r.createdTimestamp / 1000)}:D>`,
          inline: true,
        },
        {
          name: '🔑 Key Permissions',
          value: perms ? (perms.length > 1000 ? perms.slice(0, 1000) + '…' : perms) : 'None',
          inline: false,
        }
      )
      .setFooter({ text: 'Nexus' });
    await interaction.reply({ embeds: [embed] });
  },
};

// -------- /afk --------
const afk = {
  data: new SlashCommandBuilder()
    .setName('afk')
    .setDescription('🥱 Set yourself as AFK. Mentions will receive an automatic reply.')
    .addStringOption((o) =>
      o
        .setName('reason')
        .setDescription('Why you are AFK')
        .setMaxLength(512)
        .setRequired(false)
    ),
  async execute(interaction) {
    const reason = interaction.options.getString('reason') || 'AFK';
    await setAfk(interaction.guild.id, interaction.user.id, reason);
    await interaction.reply({
      content: `💤 You are now AFK — **${reason}**. I'll let others know when they mention you.`,
      ephemeral: true,
    });
  },
};

// -------- /pickteam --------
const pickteam = {
  data: new SlashCommandBuilder()
    .setName('pickteam')
    .setDescription('🧑‍🤝‍🧑 Split mentioned members into random teams.')
    .addStringOption((o) =>
      o
        .setName('members')
        .setDescription('Mention users separated by spaces, or paste their IDs')
        .setRequired(true)
    )
    .addIntegerOption((o) =>
      o
        .setName('teams')
        .setDescription('Number of teams (default 2)')
        .setMinValue(2)
        .setMaxValue(10)
        .setRequired(false)
    ),
  async execute(interaction) {
    const raw = interaction.options.getString('members');
    const teamCount = interaction.options.getInteger('teams') || 2;

    const ids = new Set();
    for (const m of raw.matchAll(/<@!?(\d+)>/g)) ids.add(m[1]);
    for (const m of raw.matchAll(/\b(\d{15,20})\b/g)) ids.add(m[1]);

    const validIds = [];
    for (const id of ids) {
      const member = await interaction.guild.members.fetch(id).catch(() => null);
      if (member) validIds.push(member);
    }

    if (validIds.length < teamCount) {
      return interaction.reply({
        content: `I need at least **${teamCount}** valid members to form ${teamCount} teams.`,
        ephemeral: true,
      });
    }

    for (let i = validIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [validIds[i], validIds[j]] = [validIds[j], validIds[i]];
    }

    const teams = Array.from({ length: teamCount }, () => []);
    validIds.forEach((m, i) => teams[i % teamCount].push(m));

    const embed = new EmbedBuilder()
      .setColor(0x8b5cf6)
      .setTitle('🎲 Team Pick')
      .setDescription(
        teams
          .map(
            (team, i) =>
              `**Team ${i + 1}**\n${team.map((m) => `<@${m.id}>`).join(', ')}`
          )
          .join('\n\n')
      )
      .setFooter({ text: 'Nexus' });

    await interaction.reply({ embeds: [embed] });
  },
};

const commands = [serverinfo, userinfo, avatar, banner, roleinfo, afk, pickteam];

export default commands;
