/**
 * Nexus — automod_feature.js
 *
 * Heat-scored automod. Each message is scored against multiple filters.
 * A per-user rolling 60-second heat window catches spam patterns that would
 * individually pass but collectively exceed threshold.
 *
 * Config (features.automod.config):
 *   action: 'delete' | 'warn' | 'timeout' | 'kick' | 'ban'
 *   timeoutMs: number (default 5 min)
 *   logChannelId: string
 *   threshold: number (default 100)
 *   blacklist: string[]
 *   nsfwDomains: string[]
 *   mentionLimit: number (default 5)
 *   emojiLimit: number (default 8)
 *   newlineLimit: number (default 10)
 *   wallOfTextLength: number (default 500)
 *   weights: { bannedWord, discordInvite, nsfwLink, phishingLink, mentionSpam,
 *              emojiSpam, newline, zalgo, wallOfText }
 */

import { PermissionsBitField } from 'discord.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { createCase, sendModLog } from './moderation_feature.js';
import { logger } from '../global_addons/error_logger.js';

const WINDOW_MS = 60_000;
const userHeat = new Map(); // `${guildId}:${userId}` -> [{ heat, at }]

function pruneAndSum(key, now) {
  const arr = (userHeat.get(key) ?? []).filter((e) => now - e.at < WINDOW_MS);
  if (arr.length === 0) userHeat.delete(key);
  else userHeat.set(key, arr);
  return arr;
}

function recordHeat(key, heat, now) {
  const arr = (userHeat.get(key) ?? []).filter((e) => now - e.at < WINDOW_MS);
  arr.push({ heat, at: now });
  userHeat.set(key, arr);
  return arr.reduce((a, b) => a + b.heat, 0);
}

// ────────────────────────────────────────────────────────────
// Heat computation
// ────────────────────────────────────────────────────────────

const DISCORD_INVITE_RE = /discord(?:app)?\.(?:com\/invite|\.gg)\/[a-z0-9-]+/i;
const PHISHING_RES = [
  /(?:free|claim|gift|bonus)\s+(?:nitro|steam|discord|robux|vbucks)/i,
  /steamcommun(?:ity|lty)\.(?:com|ru)\/gift/i,
  /(?:airdrop|claim)\s+(?:crypto|sol|eth)/i,
];
const ZALGO_RE = /[\u0300-\u036f\u0489\u030a-\u030d\u030e-\u0334\u0335-\u0338\u0339-\u034d\u034f\u0350-\u0352\u0353-\u0357\u0358-\u035b\u0489]/g;
const EMOJI_RE = /<a?:\w+:\d+>|[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;

function computeHeat(message, cfg) {
  const content = message.content ?? '';
  const lower = content.toLowerCase();
  const w = cfg.weights ?? {};
  let heat = 0;
  const reasons = [];

  // Blacklist
  for (const word of cfg.blacklist ?? []) {
    if (!word) continue;
    if (lower.includes(String(word).toLowerCase())) {
      heat += w.bannedWord ?? 100;
      reasons.push(`banned word: ${word}`);
      break;
    }
  }

  // Discord invite
  if (DISCORD_INVITE_RE.test(content)) {
    heat += w.discordInvite ?? 100;
    reasons.push('discord invite');
  }

  // Mentions
  const mentionCount = (message.mentions?.users?.size ?? 0) + (message.mentions?.roles?.size ?? 0);
  const mentionLimit = cfg.mentionLimit ?? 5;
  if (mentionCount > mentionLimit) {
    heat += (mentionCount - mentionLimit) * (w.mentionSpam ?? 40);
    reasons.push(`mentions (${mentionCount})`);
  }

  // Emoji spam
  const emojiCount = (content.match(EMOJI_RE) ?? []).length;
  const emojiLimit = cfg.emojiLimit ?? 8;
  if (emojiCount > emojiLimit) {
    heat += (emojiCount - emojiLimit) * (w.emojiSpam ?? 20);
    reasons.push(`emoji (${emojiCount})`);
  }

  // Newlines
  const newlines = (content.match(/\n/g) ?? []).length;
  const newlineLimit = cfg.newlineLimit ?? 10;
  if (newlines > newlineLimit) {
    heat += (newlines - newlineLimit) * (w.newline ?? 15);
    reasons.push(`newlines (${newlines})`);
  }

  // Wall of text (long, single-block)
  const wallLimit = cfg.wallOfTextLength ?? 500;
  if (content.length > wallLimit && newlines < 3) {
    heat += w.wallOfText ?? 20;
    reasons.push('wall of text');
  }

  // Zalgo
  const zalgo = (content.match(ZALGO_RE) ?? []).length;
  if (zalgo > 15) {
    heat += w.zalgo ?? 60;
    reasons.push(`zalgo (${zalgo})`);
  }

  // Phishing
  for (const re of PHISHING_RES) {
    if (re.test(lower)) {
      heat += w.phishingLink ?? 150;
      reasons.push('phishing pattern');
      break;
    }
  }

  // NSFW domains
  for (const d of cfg.nsfwDomains ?? []) {
    if (d && lower.includes(String(d).toLowerCase())) {
      heat += w.nsfwLink ?? 100;
      reasons.push(`nsfw link: ${d}`);
      break;
    }
  }

  // Attachment / embed / sticker weights (opt-in)
  if (message.attachments?.size && w.attachmentWeight) {
    heat += w.attachmentWeight;
    reasons.push('attachment');
  }
  if (message.embeds?.length && w.embedWeight) {
    heat += w.embedWeight;
    reasons.push('embed');
  }
  if (message.stickers?.size && w.stickerWeight) {
    heat += w.stickerWeight;
    reasons.push('sticker');
  }

  return { heat, reasons };
}

// ────────────────────────────────────────────────────────────
// Action
// ────────────────────────────────────────────────────────────

async function applyAction(message, cfg, heat, reasons) {
  const member = message.member;
  const guild = message.guild;
  if (!member || !guild) return;

  // Exempt admins and owners
  if (member.id === guild.ownerId) return;
  if (member.permissions.has(PermissionsBitField.Flags.Administrator)) return;

  const action = cfg.action ?? 'delete';
  const reason = `Automod: ${reasons.join(', ')} (heat ${heat})`;
  const moderator = { id: guild.client.user.id, tag: guild.client.user.tag, username: guild.client.user.username };

  try {
    await message.delete().catch(() => {});
  } catch { /* ignore */ }

  let modCase = null;

  switch (action) {
    case 'delete':
      break;
    case 'warn':
      modCase = await createCase({ guildId: guild.id, type: 'warn', target: message.author, moderator, reason });
      break;
    case 'timeout': {
      const ms = cfg.timeoutMs ?? 5 * 60_000;
      await member.timeout(ms, reason).catch(() => {});
      modCase = await createCase({ guildId: guild.id, type: 'timeout', target: message.author, moderator, reason, duration: ms });
      break;
    }
    case 'kick':
      await member.kick(reason).catch(() => {});
      modCase = await createCase({ guildId: guild.id, type: 'kick', target: message.author, moderator, reason });
      break;
    case 'ban':
      await guild.members.ban(message.author.id, { reason }).catch(() => {});
      modCase = await createCase({ guildId: guild.id, type: 'ban', target: message.author, moderator, reason });
      break;
    default:
      break;
  }

  if (modCase) await sendModLog(guild, modCase);

  const logChannelId = cfg.logChannelId;
  if (logChannelId) {
    const logChannel = guild.channels.cache.get(logChannelId);
    if (logChannel?.isTextBased?.()) {
      await logChannel.send(
        `🛡️ AutoMod took action **${action}** on <@${message.author.id}> in <#${message.channel.id}> — ${reason}`,
      ).catch(() => {});
    }
  } else {
    logger.debug({ guildId: guild.id, userId: message.author.id, heat, reasons }, 'AutoMod action applied');
  }
}

// ────────────────────────────────────────────────────────────
// Public entry
// ────────────────────────────────────────────────────────────

export async function handleMessage(message) {
  if (!message.guild || message.author.bot || message.system) return;

  const doc = await getGuildConfig(message.guild.id).catch(() => null);
  const cfg = doc?.features?.automod;
  if (!cfg?.enabled) return;

  const config = cfg.config ?? {};
  const threshold = config.threshold ?? 100;
  const { heat, reasons } = computeHeat(message, config);
  if (heat <= 0) return;

  const key = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();
  pruneAndSum(key, now);
  const cumulative = recordHeat(key, heat, now);

  // Single-message threshold OR cumulative-spam threshold (1.5×)
  if (heat >= threshold || cumulative >= threshold * 1.5) {
    await applyAction(message, config, cumulative >= threshold * 1.5 ? cumulative : heat, reasons);
    userHeat.delete(key);
  }
}