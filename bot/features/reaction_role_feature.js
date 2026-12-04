/**
 * Nexus — reaction_role_feature.js
 *
 * Button/select-based reaction roles. Panels live in ReactionRolePanel.
 * customId prefixes: rr:toggle:<panelId>:<roleId>, rr:select:<panelId>
 */

import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
} from 'discord.js';
import { ReactionRolePanel } from '../../data/schemas/models/ReactionRolePanel.js';
import { renderMessage, buildDiscordPayload } from '../global_addons/embed_renderer.js';
import { canManageRole } from '../global_addons/permission_guard.js';
import { logger } from '../global_addons/error_logger.js';

function buildComponents(panel) {
  if (panel.mode === 'dropdown') {
    const menu = new StringSelectMenuBuilder()
      .setCustomId(`rr:select:${panel._id}`)
      .setPlaceholder(panel.name.slice(0, 150))
      .setMinValues(1)
      .setMaxValues(panel.options.length)
      .addOptions(
        panel.options.map((o) => ({
          label: o.label.slice(0, 100),
          value: o.roleId,
          description: o.description?.slice(0, 100) || undefined,
          emoji: o.emoji || undefined,
        })),
      );
    return [new ActionRowBuilder().addComponents(menu)];
  }

  // Buttons — up to 5 rows × 5 buttons = 25
  const rows = [];
  let current = new ActionRowBuilder();
  let count = 0;
  for (const opt of panel.options.slice(0, 25)) {
    const b = new ButtonBuilder()
      .setCustomId(`rr:toggle:${panel._id}:${opt.roleId}`)
      .setLabel(opt.label.slice(0, 80))
      .setStyle(ButtonStyle.Secondary);
    if (opt.emoji) b.setEmoji(opt.emoji);
    current.addComponents(b);
    count++;
    if (count % 5 === 0) {
      rows.push(current);
      current = new ActionRowBuilder();
    }
  }
  if (current.components.length > 0) rows.push(current);
  return rows;
}

export async function createPanel({ guild, channel, name, mode, options, payload, createdBy }) {
  if (!channel?.isTextBased?.()) throw new Error('Channel is not text-based.');
  if (!options?.length) throw new Error('At least one option is required.');

  const bot = guild.members.me;
  for (const opt of options) {
    const role = guild.roles.cache.get(opt.roleId);
    if (!role) throw new Error(`Role ${opt.roleId} not found.`);
    if (!bot || !canManageRole(guild, bot, role)) {
      throw new Error(`Nexus cannot manage role "${role.name}" — check hierarchy.`);
    }
  }

  const defaultPayload = {
    content: '',
    embeds: [{
      title: name,
      description: 'Select a role below to toggle it.',
      color: '#8B5CF6',
      fields: [],
      author: { name: '', url: '', icon_url: '' },
      footer: { text: '', icon_url: '' },
      thumbnail: { url: '' },
      image: { url: '' },
      timestamp: false,
    }],
  };

  const { payload: resolved, validation } = renderMessage(
    payload ?? defaultPayload,
    { guild, botName: guild.client.user?.username },
    'reaction_role',
  );
  if (!validation.valid) throw new Error('Panel payload failed validation.');

  // Temporary send with placeholder components, then re-edit with real panel ID
  const body = buildDiscordPayload(resolved);
  body.components = [];
  const sent = await channel.send(body);

  const panel = await ReactionRolePanel.create({
    guildId: guild.id,
    channelId: channel.id,
    messageId: sent.id,
    name,
    mode: mode ?? 'multi',
    options,
    createdBy,
  });

  await sent.edit({ components: buildComponents(panel) }).catch(() => {});
  return panel;
}

async function toggleRole(interaction, panel, roleId) {
  const role = interaction.guild.roles.cache.get(roleId);
  if (!role) {
    await interaction.reply({ content: 'That role no longer exists.', ephemeral: true });
    return;
  }

  const has = interaction.member.roles.cache.has(roleId);

  if (panel.mode === 'single' && !has) {
    // Remove other panel options first
    const otherIds = panel.options.map((o) => o.roleId).filter((id) => id !== roleId);
    for (const id of otherIds) {
      if (interaction.member.roles.cache.has(id)) {
        await interaction.member.roles.remove(id, 'Single-mode reaction role').catch(() => {});
      }
    }
    await interaction.member.roles.add(roleId, 'Reaction role').catch(() => {});
    await interaction.reply({ content: `✅ You now have **${role.name}**.`, ephemeral: true });
    return;
  }

  if (has) {
    await interaction.member.roles.remove(roleId, 'Reaction role toggle').catch(() => {});
    await interaction.reply({ content: `❌ Removed **${role.name}**.`, ephemeral: true });
  } else {
    await interaction.member.roles.add(roleId, 'Reaction role toggle').catch(() => {});
    await interaction.reply({ content: `✅ You now have **${role.name}**.`, ephemeral: true });
  }
}

export async function handleButton(interaction, parts) {
  const [action, panelId, roleId] = parts;
  if (action !== 'toggle' || !panelId || !roleId) return false;
  const panel = await ReactionRolePanel.findById(panelId).catch(() => null);
  if (!panel || !panel.enabled) {
    await interaction.reply({ content: 'Panel is disabled.', ephemeral: true });
    return true;
  }
  await toggleRole(interaction, panel, roleId);
  return true;
}

export async function handleSelect(interaction, parts) {
  const [action, panelId] = parts;
  if (action !== 'select' || !panelId) return false;
  const panel = await ReactionRolePanel.findById(panelId).catch(() => null);
  if (!panel || !panel.enabled) {
    await interaction.reply({ content: 'Panel is disabled.', ephemeral: true });
    return true;
  }
  const chosen = interaction.values;
  const otherIds = panel.options.map((o) => o.roleId).filter((id) => !chosen.includes(id));

  for (const id of otherIds) {
    if (interaction.member.roles.cache.has(id)) {
      await interaction.member.roles.remove(id, 'Reaction role dropdown').catch(() => {});
    }
  }
  for (const id of chosen) {
    if (!interaction.member.roles.cache.has(id)) {
      await interaction.member.roles.add(id, 'Reaction role dropdown').catch(() => {});
    }
  }
  const names = chosen
    .map((id) => interaction.guild.roles.cache.get(id)?.name ?? id)
    .join(', ');
  await interaction.reply({ content: `✅ Roles updated: ${names}`, ephemeral: true });
  return true;
}

export async function deletePanel(panelId) {
  return ReactionRolePanel.findByIdAndDelete(panelId);
}

export async function listPanels(guildId) {
  return ReactionRolePanel.find({ guildId }).sort({ createdAt: -1 }).lean();
}

export async function repostPanel(client, panelId) {
  const panel = await ReactionRolePanel.findById(panelId);
  if (!panel) throw new Error('Panel not found.');
  const guild = client.guilds.cache.get(panel.guildId);
  if (!guild) throw new Error('Guild not cached.');
  const channel = guild.channels.cache.get(panel.channelId);
  if (!channel?.isTextBased?.()) throw new Error('Channel gone.');
  const old = await channel.messages.fetch(panel.messageId).catch(() => null);
  if (old) await old.delete().catch(() => {});
  logger.info({ guildId: panel.guildId, panelId }, 'Panel repost requested');
  // Simplest safe behavior: re-create on the same channel with default payload
  const sent = await channel.send({
    content: 'Reaction roles panel',
    components: buildComponents(panel),
  });
  panel.messageId = sent.id;
  await panel.save();
  return panel;
}