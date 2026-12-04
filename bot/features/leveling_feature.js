/**
 * Nexus — leveling_feature.js
 *
 * XP-based leveling with role rewards and rank cards. Handles per-message XP
 * grants (with cooldown), level-up notifications, and rank card rendering.
 */

import { createCanvas, loadImage } from '@napi-rs/canvas';
import { AttachmentBuilder } from 'discord.js';
import { Leveling } from '../../data/schemas/models/Leveling.js';
import { RankCard } from '../../data/schemas/models/RankCard.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { applyCooldown } from '../global_addons/cooldown_manager.js';
import { renderMessage, buildDiscordPayload } from '../global_addons/embed_renderer.js';
import { canManageRole } from '../global_addons/permission_guard.js';
import { logger } from '../global_addons/error_logger.js';

const DEFAULT_XP_MIN = 15;
const DEFAULT_XP_MAX = 25;
const DEFAULT_COOLDOWN_MS = 60_000;

export function xpForLevel(level) {
  return 5 * level * level + 50 * level + 100;
}

export function totalXpForLevel(level) {
  let total = 0;
  for (let i = 0; i < level; i++) total += xpForLevel(i);
  return total;
}

export function levelFromTotalXp(totalXp) {
  let level = 0;
  let acc = 0;
  while (true) {
    const need = xpForLevel(level);
    if (acc + need > totalXp) break;
    acc += need;
    level++;
  }
  return { level, currentXp: totalXp - acc, needed: xpForLevel(level) };
}

// ────────────────────────────────────────────────────────────
// Message XP
// ────────────────────────────────────────────────────────────

export async function handleMessage(message) {
  if (!message.guild || message.author.bot) return;
  if ((message.content ?? '').length < 2) return;

  const doc = await getGuildConfig(message.guild.id).catch(() => null);
  const cfg = doc?.features?.levels;
  if (!cfg || cfg.enabled === false) return;

  const cooldownMs = cfg.config?.cooldownMs ?? DEFAULT_COOLDOWN_MS;
  const cd = applyCooldown(`xp:${message.guild.id}:${message.author.id}`, cooldownMs);
  if (!cd.applied) return;

  const min = cfg.config?.xpMin ?? DEFAULT_XP_MIN;
  const max = cfg.config?.xpMax ?? DEFAULT_XP_MAX;
  const gained = Math.floor(Math.random() * (max - min + 1)) + min;

  const before = await Leveling.findOneAndUpdate(
    { guildId: message.guild.id, userId: message.author.id },
    { $setOnInsert: { guildId: message.guild.id, userId: message.author.id } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  const newTotal = (before.totalXp ?? 0) + gained;
  const { level: newLevel, currentXp, needed } = levelFromTotalXp(newTotal);

  await Leveling.updateOne(
    { guildId: message.guild.id, userId: message.author.id },
    { $set: { totalXp: newTotal, level: newLevel, xp: currentXp, lastXpAt: new Date() } },
  );

  if (newLevel > (before.level ?? 0)) {
    await handleLevelUp(message, cfg, newLevel, newTotal);
  }
}

async function handleLevelUp(message, cfg, newLevel, totalXp) {
  // Role rewards
  const rewards = cfg.config?.rewardRoles ?? [];
  const bot = message.guild.members.me;
  for (const reward of rewards) {
    if (reward.level !== newLevel) continue;
    const role = message.guild.roles.cache.get(reward.roleId);
    if (role && bot && canManageRole(message.guild, bot, role)) {
      await message.member.roles.add(role.id, `Level ${newLevel} reward`).catch(() => {});
    }
  }

  // Announcement
  const channelId = cfg.config?.levelUpChannelId;
  const channel = channelId ? message.guild.channels.cache.get(channelId) : message.channel;
  if (!channel?.isTextBased?.()) return;

  const payload = cfg.config?.levelUpMessage ?? {
    content: '{user.mention} reached **level {level}**!',
    embeds: [],
  };
  const ctx = {
    user: message.author,
    member: message.member,
    guild: message.guild,
    channel,
    level: newLevel,
    xp: totalXp,
    botName: message.client.user?.username,
  };
  const { payload: resolved, validation } = renderMessage(payload, ctx, 'level_up');
  if (!validation.valid) return;
  await channel.send(buildDiscordPayload(resolved)).catch(() => {});
}

// ────────────────────────────────────────────────────────────
// Rank card
// ────────────────────────────────────────────────────────────

export async function renderRankCard(member, stats, rank, customization) {
  const canvas = createCanvas(900, 260);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b0b0f';
  ctx.fillRect(0, 0, 900, 260);

  if (customization?.backgroundUrl) {
    try {
      const bg = await loadImage(customization.backgroundUrl);
      ctx.globalAlpha = 0.35;
      ctx.drawImage(bg, 0, 0, 900, 260);
      ctx.globalAlpha = 1;
    } catch { /* fall back */ }
  }

  const accent = customization?.accentColor ?? '#8B5CF6';
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 8, 260);

  try {
    const avatar = await loadImage(member.user.displayAvatarURL({ size: 256, extension: 'png' }));
    ctx.save();
    ctx.beginPath();
    ctx.arc(140, 130, 90, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatar, 50, 40, 180, 180);
    ctx.restore();
  } catch { /* no avatar */ }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText(member.user.username.slice(0, 20), 280, 100);

  ctx.fillStyle = '#c4b5fd';
  ctx.font = '22px sans-serif';
  ctx.fillText(`Rank #${rank}`, 280, 135);
  ctx.fillText(`Level ${stats.level}`, 480, 135);

  // XP bar
  const barX = 280;
  const barY = 175;
  const barW = 560;
  const barH = 24;
  ctx.fillStyle = '#1e1e28';
  ctx.beginPath();
  ctx.roundRect?.(barX, barY, barW, barH, 12);
  if (!ctx.roundRect) ctx.rect(barX, barY, barW, barH);
  ctx.fill();

  const pct = Math.min(1, stats.xp / Math.max(1, stats.needed));
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect?.(barX, barY, barW * pct, barH, 12);
  if (!ctx.roundRect) ctx.rect(barX, barY, barW * pct, barH);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '18px sans-serif';
  ctx.fillText(`${stats.xp} / ${stats.needed} XP`, barX, barY + barH + 22);

  return new AttachmentBuilder(canvas.toBuffer('image/png'), { name: 'rank.png' });
}

export async function getUserStats(guildId, userId) {
  const doc = await Leveling.findOne({ guildId, userId }).lean();
  if (!doc) return { level: 0, xp: 0, needed: xpForLevel(0), totalXp: 0 };
  const { level, currentXp, needed } = levelFromTotalXp(doc.totalXp ?? 0);
  return { level, xp: currentXp, needed, totalXp: doc.totalXp ?? 0 };
}

export async function getRank(guildId, userId) {
  const doc = await Leveling.findOne({ guildId, userId }).lean();
  if (!doc) return 0;
  const better = await Leveling.countDocuments({ guildId, totalXp: { $gt: doc.totalXp ?? 0 } });
  return better + 1;
}

export async function getLeaderboard(guildId, limit = 10) {
  return Leveling.find({ guildId }).sort({ totalXp: -1 }).limit(limit).lean();
}

export async function addXp(guildId, userId, amount) {
  if (amount === 0) return { before: null, after: null };
  const doc = await Leveling.findOneAndUpdate(
    { guildId, userId },
    { $setOnInsert: { guildId, userId }, $inc: { totalXp: amount } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  if (doc.totalXp < 0) doc.totalXp = 0;
  const { level, currentXp, needed } = levelFromTotalXp(doc.totalXp);
  doc.level = level;
  doc.xp = currentXp;
  await doc.save();
  return { totalXp: doc.totalXp, level, needed };
}

export async function setLevel(guildId, userId, level) {
  const total = totalXpForLevel(level);
  const doc = await Leveling.findOneAndUpdate(
    { guildId, userId },
    { $setOnInsert: { guildId, userId }, $set: { totalXp: total, level, xp: 0 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return doc;
}

export async function resetXp(guildId, userId) {
  if (userId) return Leveling.deleteOne({ guildId, userId });
  return Leveling.deleteMany({ guildId });
}

export async function getOrCreateRankCard(guildId, userId) {
  return RankCard.findOneAndUpdate(
    { guildId, userId },
    { $setOnInsert: { guildId, userId } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}