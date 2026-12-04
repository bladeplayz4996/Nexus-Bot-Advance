/**
 * Nexus — ticket_feature.js
 *
 * Ticket system: panel (create button) → channel with permissions → close/claim/reopen.
 * Transcripts are attached as .txt when closing.
 */

import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType,
  PermissionFlagsBits, AttachmentBuilder,
} from 'discord.js';
import { Ticket } from '../../data/schemas/models/Ticket.js';
import { getGuildConfig, incrementCounter } from '../global_addons/config_manager.js';
import { renderMessage, buildDiscordPayload } from '../global_addons/embed_renderer.js';
import { canManageRole } from '../global_addons/permission_guard.js';
import { logger, logError } from '../global_addons/error_logger.js';

// ────────────────────────────────────────────────────────────
// Panel (used by commands in STEP 07 + dashboard in STEP 16)
// ────────────────────────────────────────────────────────────

export async function buildPanelMessage(guild) {
  const doc = await getGuildConfig(guild.id);
  const cfg = doc.features?.tickets?.config;
  if (!cfg?.panelChannelId) throw new Error('Ticket panel channel not configured');
  const channel = guild.channels.cache.get(cfg.panelChannelId);
  if (!channel?.isTextBased?.()) throw new Error('Invalid ticket panel channel');

  const payload = cfg.panel ?? { content: 'Click to open a ticket.', embeds: [] };
  const { payload: resolved, validation } = renderMessage(payload, { guild, botName: guild.client.user?.username }, 'ticket');
  if (!validation.valid) throw new Error('Ticket panel payload invalid');

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ticket:create').setLabel('Open Ticket').setStyle(ButtonStyle.Success).setEmoji('📩'),
  );

  const body = buildDiscordPayload(resolved);
  body.components = [row];
  const sent = await channel.send(body);
  return sent;
}

// ────────────────────────────────────────────────────────────
// Create ticket
// ────────────────────────────────────────────────────────────

export async function createTicket(interaction) {
  const guild = interaction.guild;
  const doc = await getGuildConfig(guild.id);
  const cfg = doc.features?.tickets?.config;
  if (!cfg?.categoryId) {
    await interaction.reply({ content: 'Tickets are not configured on this server.', ephemeral: true });
    return;
  }

  // Check existing open tickets for this user
  const maxOpen = cfg.maxOpenPerUser ?? 1;
  const open = await Ticket.countDocuments({ guildId: guild.id, openerId: interaction.user.id, status: 'open' });
  if (open >= maxOpen) {
    await interaction.reply({ content: `You already have ${open} open ticket(s). Please close them first.`, ephemeral: true });
    return;
  }

  const ticketNumber = await incrementCounter(guild.id, 'ticketNumber');

  // Create channel
  const botMember = guild.members.me;
  if (!botMember?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await interaction.reply({ content: 'Nexus lacks permission to create channels.', ephemeral: true });
    return;
  }

  const nameFormat = cfg.namingFormat ?? 'ticket-{ticket.number}';
  const channelName = nameFormat.replace('{ticket.number}', String(ticketNumber)).replace('{ticket.id}', '').toLowerCase().slice(0, 100);

  const overwrites = [
    { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
    { id: botMember.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ReadMessageHistory] },
  ];

  for (const roleId of cfg.supportRoles ?? []) {
    const role = guild.roles.cache.get(roleId);
    if (role && canManageRole(guild, botMember, role)) {
      overwrites.push({ id: roleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] });
    }
  }

  const channel = await guild.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent: cfg.categoryId,
    permissionOverwrites: overwrites,
    topic: `Ticket #${ticketNumber} • Opened by ${interaction.user.tag}`,
  });

  const ticket = await Ticket.create({
    guildId: guild.id,
    ticketNumber,
    channelId: channel.id,
    openerId: interaction.user.id,
    openerTag: interaction.user.tag,
    category: cfg.categoryName ?? 'general',
    status: 'open',
  });

  const ctx = {
    user: interaction.user,
    guild,
    ticketId: ticket._id.toString(),
    ticketNumber: ticket.ticketNumber,
    ticketOpener: interaction.user,
    botName: guild.client.user?.username,
  };

  const welcomePayload = cfg.ticketMessage ?? {
    content: 'Hello {ticket.opener}, a staff member will assist you shortly. Ticket #{ticket.number}.',
    embeds: [],
  };
  const { payload, validation } = renderMessage(welcomePayload, ctx, 'ticket');
  if (validation.valid) {
    const body = buildDiscordPayload(payload);
    body.components = [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`ticket:claim:${ticket._id}`).setLabel('Claim').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`ticket:close:${ticket._id}`).setLabel('Close').setStyle(ButtonStyle.Danger),
      ),
    ];
    await channel.send(body).catch(() => {});
  }

  await interaction.reply({ content: `Ticket created: <#${channel.id}>`, ephemeral: true });
}

// ────────────────────────────────────────────────────────────
// Close / claim / reopen
// ────────────────────────────────────────────────────────────

async function buildTranscript(channel) {
  try {
    const messages = await channel.messages.fetch({ limit: 100 });
    const sorted = [...messages.values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp);
    const lines = sorted.map(
      (m) => `[${new Date(m.createdTimestamp).toISOString()}] ${m.author.tag}: ${m.content || '[embed/attachment]'}`,
    );
    const buf = Buffer.from(lines.join('\n'), 'utf8');
    return new AttachmentBuilder(buf, { name: `transcript-${channel.name}.txt` });
  } catch {
    return null;
  }
}

export async function closeTicket(interaction, ticketId) {
  const ticket = await Ticket.findById(ticketId).catch(() => null);
  if (!ticket || ticket.status === 'closed') {
    await interaction.reply({ content: 'Ticket is already closed or not found.', ephemeral: true });
    return;
  }

  const doc = await getGuildConfig(interaction.guild.id);
  const cfg = doc.features?.tickets?.config ?? {};
  const channel = interaction.guild.channels.cache.get(ticket.channelId);

  if (channel) {
    const transcript = await buildTranscript(channel);

    // Send transcript to log channel
    if (cfg.transcriptChannelId) {
      const logChannel = interaction.guild.channels.cache.get(cfg.transcriptChannelId);
      if (logChannel?.isTextBased?.()) {
        const files = transcript ? [transcript] : [];
        await logChannel.send({
          content: `Ticket #${ticket.ticketNumber} closed by ${interaction.user.tag}. Opener: <@${ticket.openerId}>.`,
          files,
        }).catch(() => {});
      }
    }

    ticket.status = 'closed';
    ticket.closedAt = new Date();
    ticket.closedBy = interaction.user.id;
    await ticket.save();

    setTimeout(() => {
      channel.delete(`Ticket closed by ${interaction.user.tag}`).catch(() => {});
    }, 5000);
  } else {
    ticket.status = 'closed';
    ticket.closedAt = new Date();
    ticket.closedBy = interaction.user.id;
    await ticket.save();
  }

  await interaction.reply({ content: 'Ticket closing in 5 seconds. Transcript archived.', ephemeral: true });
}

export async function claimTicket(interaction, ticketId) {
  const ticket = await Ticket.findById(ticketId).catch(() => null);
  if (!ticket) {
    await interaction.reply({ content: 'Ticket not found.', ephemeral: true });
    return;
  }
  if (ticket.claimedBy) {
    await interaction.reply({ content: `Already claimed by <@${ticket.claimedBy}>.`, ephemeral: true });
    return;
  }
  ticket.claimedBy = interaction.user.id;
  await ticket.save();
  await interaction.reply({ content: `Ticket claimed by ${interaction.user}.` });
}

export async function handleButton(interaction, parts) {
  const [action, ticketId] = parts;
  if (action === 'create') return createTicket(interaction).then(() => true);
  if (action === 'close' && ticketId) return closeTicket(interaction, ticketId).then(() => true);
  if (action === 'claim' && ticketId) return claimTicket(interaction, ticketId).then(() => true);
  return false;
}