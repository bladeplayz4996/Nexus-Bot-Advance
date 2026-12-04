/**
 * Nexus — verification_feature.js
 *
 * Verification flow:
 *   - User joins → pending Verification row + prompt sent (DM or channel).
 *   - User clicks Verify → depending on method:
 *       instant  → verified immediately
 *       button   → verified after a single click (rules-agreement style)
 *       captcha  → captcha image is replied; a second "Enter Code" button
 *                  opens the code modal (Discord requires modals to be the
 *                  FIRST response to a component interaction).
 *   - Success  → verified role granted, unverified role removed.
 *   - Expiry   → kicked after `kickAfterMinutes` (scheduler).
 */

import { randomBytes } from 'node:crypto';
import { createCanvas } from '@napi-rs/canvas';
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder,
  ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags,
} from 'discord.js';
import { Verification } from '../../data/schemas/models/Verification.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { logger } from '../global_addons/error_logger.js';

const CAPTCHA_TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 3;

// ────────────────────────────────────────────────────────────
// Captcha rendering
// ────────────────────────────────────────────────────────────

function randomCode(length = 5) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

async function renderCaptcha(code) {
  const canvas = createCanvas(320, 120);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b0b0f';
  ctx.fillRect(0, 0, 320, 120);

  ctx.strokeStyle = 'rgba(139,92,246,0.4)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * 320, Math.random() * 120);
    ctx.lineTo(Math.random() * 320, Math.random() * 120);
    ctx.stroke();
  }

  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.3})`;
    ctx.fillRect(Math.random() * 320, Math.random() * 120, 2, 2);
  }

  ctx.font = 'bold 54px sans-serif';
  ctx.fillStyle = '#c4b5fd';
  code.split('').forEach((ch, i) => {
    const x = 30 + i * 56;
    const y = 80 + (Math.random() * 10 - 5);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((Math.random() * 0.3) - 0.15);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });

  return canvas.toBuffer('image/png');
}

// ────────────────────────────────────────────────────────────
// Start verification
// ────────────────────────────────────────────────────────────

export async function startVerificationFor(guild, member, { reason = null } = {}) {
  const doc = await getGuildConfig(guild.id).catch(() => null);
  const cfg = doc?.features?.verification?.config;
  if (!cfg) return;

  const existing = await Verification.findOne({
    guildId: guild.id, userId: member.id, status: 'pending',
  });
  if (existing && existing.expiresAt > new Date()) return;

  if (cfg.unverifiedRoleId) {
    const role = guild.roles.cache.get(cfg.unverifiedRoleId);
    if (role) await member.roles.add(role.id, 'Unverified').catch(() => {});
  }

  const token = randomBytes(8).toString('hex');
  const method = cfg.method ?? 'button';

  await Verification.create({
    guildId: guild.id,
    userId: member.id,
    token,
    method,
    captchaAnswer: method === 'captcha' ? randomCode() : null,
    expiresAt: new Date(Date.now() + CAPTCHA_TTL_MS),
    status: 'pending',
  });

  const targetChannelId = cfg.channelId;
  const targetChannel = targetChannelId ? guild.channels.cache.get(targetChannelId) : null;

  const embed = new EmbedBuilder()
    .setTitle('Verification Required')
    .setDescription(
      cfg.welcomeMessage ??
      `Welcome to **${guild.name}**! Click the button below to verify${reason ? ` (${reason})` : ''}.`,
    )
    .setColor('#8B5CF6');

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`verify:start:${token}`)
      .setLabel('Verify')
      .setStyle(ButtonStyle.Success)
      .setEmoji('✅'),
  );

  if (targetChannel?.isTextBased?.()) {
    await targetChannel.send({ content: `<@${member.id}>`, embeds: [embed], components: [row] }).catch(() => {});
  } else {
    await member.send({ embeds: [embed], components: [row] }).catch(() => {
      logger.debug({ guildId: guild.id, userId: member.id }, 'Cannot DM verification prompt');
    });
  }
}

// ────────────────────────────────────────────────────────────
// Completion helpers
// ────────────────────────────────────────────────────────────

async function getRecord(token) {
  return Verification.findOne({ token }).catch(() => null);
}

async function completeVerification(interaction, record) {
  const guild = interaction.guild;
  const cfg = (await getGuildConfig(guild.id).catch(() => null))?.features?.verification?.config;
  if (!cfg) return;

  const member = await guild.members.fetch(record.userId).catch(() => null);
  if (member) {
    if (cfg.verifiedRoleId) {
      const verified = guild.roles.cache.get(cfg.verifiedRoleId);
      if (verified) await member.roles.add(verified.id, 'Verified').catch(() => {});
    }
    if (cfg.unverifiedRoleId) {
      const unverified = guild.roles.cache.get(cfg.unverifiedRoleId);
      if (unverified) await member.roles.remove(unverified.id, 'Verified').catch(() => {});
    }
  }

  record.status = 'verified';
  record.verifiedAt = new Date();
  await record.save();
}

async function openCaptchaModal(interaction, record) {
  const modal = new ModalBuilder()
    .setCustomId(`verify:submit:${record.token}`)
    .setTitle('Enter the code');

  const input = new TextInputBuilder()
    .setCustomId('code')
    .setLabel('Captcha code from the image')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMinLength(4)
    .setMaxLength(8);

  modal.addComponents(new ActionRowBuilder().addComponents(input));
  await interaction.showModal(modal);
}

// ────────────────────────────────────────────────────────────
// Button dispatch
// ────────────────────────────────────────────────────────────

export async function handleButton(interaction, parts) {
  const [action, token] = parts;

  // ── Verify (initial click) ─────────────────────────────
  if (action === 'start' && token) {
    const record = await getRecord(token);
    if (!record || record.status !== 'pending' || record.expiresAt < new Date()) {
      await interaction.reply({ content: 'This verification is expired. Ask an admin for a new link.', flags: MessageFlags.Ephemeral });
      return true;
    }
    if (interaction.user.id !== record.userId) {
      await interaction.reply({ content: 'This verification belongs to another user.', flags: MessageFlags.Ephemeral });
      return true;
    }

    if (record.method === 'captcha') {
      const buf = await renderCaptcha(record.captchaAnswer);
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`verify:entercode:${record.token}`)
          .setLabel('Enter Code')
          .setStyle(ButtonStyle.Primary)
          .setEmoji('⌨️'),
      );
      await interaction.reply({
        content: 'Read the code from the image above, then click "Enter Code" to submit it.',
        files: [{ attachment: buf, name: 'captcha.png' }],
        components: [row],
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }

    await completeVerification(interaction, record);
    await interaction.reply({ content: '✅ Verified! Welcome to the server.', flags: MessageFlags.Ephemeral });
    return true;
  }

  // ── Enter code (opens modal; Discord requires modal-as-first-response) ──
  if (action === 'entercode' && token) {
    const record = await getRecord(token);
    if (!record || record.status !== 'pending' || record.expiresAt < new Date()) {
      await interaction.reply({ content: 'Verification expired.', flags: MessageFlags.Ephemeral });
      return true;
    }
    if (interaction.user.id !== record.userId) {
      await interaction.reply({ content: 'Not your verification.', flags: MessageFlags.Ephemeral });
      return true;
    }
    await openCaptchaModal(interaction, record);
    return true;
  }

  return false;
}

// ────────────────────────────────────────────────────────────
// Modal dispatch
// ────────────────────────────────────────────────────────────

export async function handleModal(interaction, parts) {
  const [action, token] = parts;
  if (action !== 'submit' || !token) return false;

  const record = await getRecord(token);
  if (!record || record.status !== 'pending' || record.expiresAt < new Date()) {
    await interaction.reply({ content: 'Verification expired.', flags: MessageFlags.Ephemeral });
    return true;
  }
  if (interaction.user.id !== record.userId) {
    await interaction.reply({ content: 'Not your verification.', flags: MessageFlags.Ephemeral });
    return true;
  }

  const answer = (interaction.fields.getTextInputValue('code') ?? '').trim().toUpperCase();
  if (answer !== record.captchaAnswer) {
    record.attempts += 1;
    await record.save();
    if (record.attempts >= MAX_ATTEMPTS) {
      record.status = 'expired';
      await record.save();
      return interaction.reply({ content: 'Too many failed attempts. Ask an admin for help.', flags: MessageFlags.Ephemeral });
    }
    return interaction.reply({ content: `Incorrect code. ${MAX_ATTEMPTS - record.attempts} attempt(s) left.`, flags: MessageFlags.Ephemeral });
  }

  await completeVerification(interaction, record);
  return interaction.reply({ content: '✅ Verified! Welcome to the server.', flags: MessageFlags.Ephemeral });
}

// ────────────────────────────────────────────────────────────
// Scheduler tick
// ────────────────────────────────────────────────────────────

export async function tick(client) {
  const expired = await Verification.find({
    status: 'pending',
    expiresAt: { $lte: new Date() },
  }).lean();

  for (const record of expired) {
    const guild = client.guilds.cache.get(record.guildId);
    if (!guild) {
      await Verification.deleteOne({ _id: record._id }).catch(() => {});
      continue;
    }

    const cfg = (await getGuildConfig(guild.id).catch(() => null))?.features?.verification?.config;
    const graceMinutes = cfg?.kickAfterMinutes ?? 15;
    const graceEnd = new Date(record.expiresAt.getTime() + graceMinutes * 60_000);
    if (new Date() < graceEnd) continue;

    if (cfg?.kickOnFail !== false) {
      const member = await guild.members.fetch(record.userId).catch(() => null);
      if (member) await member.kick('Verification timeout').catch(() => {});
    }

    await Verification.updateOne({ _id: record._id }, { $set: { status: 'expired' } }).catch(() => {});
  }
}