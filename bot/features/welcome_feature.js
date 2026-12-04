/**
 * Nexus — welcome_feature.js
 *
 * Handles guildMemberAdd / guildMemberRemove / guildBanAdd /
 * guildMemberUpdate(boost). Fires welcome, leave, ban, boost announcements,
 * optional welcome DM, and optional welcome card image.
 */

import { createCanvas, loadImage } from '@napi-rs/canvas';
import { AttachmentBuilder } from 'discord.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { sendPayload } from '../global_addons/message_sender.js';
import { logger, logError } from '../global_addons/error_logger.js';
import { runRules } from './action_feature.js';

// ────────────────────────────────────────────────────────────
// Welcome card
// ────────────────────────────────────────────────────────────

async function renderWelcomeCard(member, cfg = {}) {
  try {
    const canvas = createCanvas(800, 280);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = cfg.bgColor || '#0b0b0f';
    ctx.fillRect(0, 0, 800, 280);
    ctx.fillStyle = cfg.accentColor || '#8B5CF6';
    ctx.fillRect(0, 0, 10, 280);

    const avatarUrl = member.user.displayAvatarURL({ size: 256, extension: 'png' });
    try {
      const avatar = await loadImage(avatarUrl);
      ctx.save();
      ctx.beginPath();
      ctx.arc(140, 140, 90, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(avatar, 50, 50, 180, 180);
      ctx.restore();
    } catch { /* keep avatar blank on failure */ }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(cfg.headline || 'Welcome!', 260, 120);

    ctx.fillStyle = '#c4b5fd';
    ctx.font = '28px sans-serif';
    ctx.fillText(member.user.username, 260, 165);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = '20px sans-serif';
    ctx.fillText(`Member #${member.guild.memberCount}`, 260, 205);

    return new AttachmentBuilder(canvas.toBuffer('image/png'), { name: 'welcome.png' });
  } catch (error) {
    logger.warn({ err: error }, 'Welcome card render failed — falling back to embed');
    return null;
  }
}

// ────────────────────────────────────────────────────────────
// Context builder
// ────────────────────────────────────────────────────────────

function buildCtx(guild, member, user) {
  return {
    user,
    member,
    guild,
    server: guild,
    channel: null,
    botName: guild.client.user?.username,
    prefix: null,
  };
}

// ────────────────────────────────────────────────────────────
// Handlers
// ────────────────────────────────────────────────────────────

export async function handleMemberAdd(member) {
  const doc = await getGuildConfig(member.guild.id).catch(() => null);
  if (!doc) return;

  const welcome = doc.features?.welcome;
  if (welcome?.enabled !== false && welcome?.config) {
    const cfg = welcome.config;
    const ctx = buildCtx(member.guild, member, member.user);

    // Channel message
    if (cfg.channelId) {
      const channel = member.guild.channels.cache.get(cfg.channelId);
      if (channel?.isTextBased?.()) {
        const files = [];
        if (cfg.card?.enabled) {
          const card = await renderWelcomeCard(member, cfg.card);
          if (card) files.push(card);
        }
        const payload = cfg.message ?? { content: 'Welcome {user.mention}!', embeds: [] };
        // If card is enabled and payload has an image slot, wire it.
        if (files.length && cfg.card?.attachToEmbed) {
          const withImage = JSON.parse(JSON.stringify(payload));
          if (withImage.embeds?.[0]) withImage.embeds[0].image = { url: 'attachment://welcome.png' };
          await sendPayload(channel, withImage, ctx, 'welcome', { files });
        } else {
          await sendPayload(channel, payload, ctx, 'welcome', { files });
        }
      }
    }

    // Welcome DM
    if (cfg.dm?.enabled && cfg.dm.message) {
      try {
        const { payload } = (await import('../global_addons/embed_renderer.js')).renderMessage(
          cfg.dm.message, ctx, 'welcome',
        );
        const { buildDiscordPayload } = await import('../global_addons/embed_renderer.js');
        const body = buildDiscordPayload(payload);
        if (body.content || body.embeds?.length) await member.send(body);
      } catch (error) {
        logger.debug({ err: error, guildId: member.guild.id }, 'Welcome DM could not be delivered');
      }
    }
  }

  // Fire action rules
  await runRules(member.guild, 'guildMemberAdd', { member, user: member.user }).catch((err) =>
    logError(err, { action: 'welcome.handleMemberAdd.runRules', guildId: member.guild.id }),
  );
}

export async function handleMemberRemove(member) {
  const doc = await getGuildConfig(member.guild.id).catch(() => null);
  if (!doc) return;

  const leave = doc.features?.leave;
  if (leave?.enabled && leave?.config?.channelId) {
    const channel = member.guild.channels.cache.get(leave.config.channelId);
    if (channel?.isTextBased?.()) {
      await sendPayload(channel, leave.config.message, buildCtx(member.guild, member, member.user), 'welcome');
    }
  }

  await runRules(member.guild, 'guildMemberRemove', { member, user: member.user }).catch((err) =>
    logError(err, { action: 'welcome.handleMemberRemove.runRules', guildId: member.guild.id }),
  );
}

export async function handleMemberBan(guild, user) {
  const doc = await getGuildConfig(guild.id).catch(() => null);
  if (!doc) return;

  const ban = doc.features?.ban_announcement;
  if (ban?.enabled && ban?.config?.channelId) {
    const channel = guild.channels.cache.get(ban.config.channelId);
    if (channel?.isTextBased?.()) {
      const ctx = { user, guild, botName: guild.client.user?.username };
      await sendPayload(channel, ban.config.message, ctx, 'ban_announcement');
    }
  }
}

export async function handleMemberUpdate(oldMember, newMember) {
  // Boost detection: premiumSince transitions from null → date
  const wasBoosting = !!oldMember?.premiumSince;
  const isBoosting = !!newMember?.premiumSince;
  if (wasBoosting || !isBoosting) return;

  const doc = await getGuildConfig(newMember.guild.id).catch(() => null);
  if (!doc) return;

  const boost = doc.features?.boost_announcement;
  if (!boost?.enabled || !boost?.config?.channelId) return;

  const channel = newMember.guild.channels.cache.get(boost.config.channelId);
  if (!channel?.isTextBased?.()) return;

  await sendPayload(
    channel,
    boost.config.message,
    buildCtx(newMember.guild, newMember, newMember.user),
    'boost',
  );
}