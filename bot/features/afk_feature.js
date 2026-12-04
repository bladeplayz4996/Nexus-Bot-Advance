/**
 * Nexus — afk_feature.js
 *
 * AFK set/clear and mention notification. Uses User.afk.{active, reason, since}.
 * One indexed read per message (author); a second read only when the message
 * contains mentions.
 */

import { User } from '../../data/schemas/models/User.js';
import { formatRemaining } from '../global_addons/cooldown_manager.js';

export async function setAfk(userId, reason = null) {
  return User.findOneAndUpdate(
    { userId },
    {
      $set: {
        'afk.active': true,
        'afk.reason': reason ? String(reason).slice(0, 200) : null,
        'afk.since': new Date(),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

export async function clearAfk(userId) {
  return User.updateOne(
    { userId },
    { $set: { 'afk.active': false, 'afk.reason': null, 'afk.since': null } },
  );
}

export async function getAfk(userId) {
  const doc = await User.findOne({ userId }).lean();
  if (!doc?.afk?.active) return null;
  return {
    reason: doc.afk.reason ?? null,
    since: doc.afk.since ?? null,
  };
}

export async function handleMessage(message) {
  if (!message.guild || message.author.bot) return;

  // ── 1. Clear own AFK ──────────────────────────────────
  const own = await User.findOne({ userId: message.author.id, 'afk.active': true }).lean();
  if (own) {
    const since = own.afk.since ? new Date(own.afk.since).getTime() : null;
    await clearAfk(message.author.id);
    const elapsed = since ? formatRemaining(Date.now() - since) : 'a while';
    await message.reply({
      content: `Welcome back ${message.author.mention}! You were AFK for **${elapsed}**.`,
      allowedMentions: { repliedUser: false },
    }).catch(() => {});
  }

  // ── 2. Notify about mentioned AFK users ───────────────
  const mentionedIds = message.mentions?.users ? [...message.mentions.users.keys()] : [];
  if (mentionedIds.length === 0) return;
  // Don't nag if the author themselves is mentioned
  const filterIds = mentionedIds.filter((id) => id !== message.author.id);
  if (filterIds.length === 0) return;

  const afkDocs = await User.find({
    userId: { $in: filterIds },
    'afk.active': true,
  }).lean();
  if (afkDocs.length === 0) return;

  const lines = afkDocs.map((u) => {
    const tag = message.mentions.users.get(u.userId)?.username ?? `user ${u.userId}`;
    const since = u.afk.since ? `<t:${Math.floor(new Date(u.afk.since).getTime() / 1000)}:R>` : '';
    const reason = u.afk.reason ? ` — ${u.afk.reason}` : '';
    return `**${tag}** is AFK${since ? ` (since ${since})` : ''}${reason}`;
  });

  await message.reply({
    content: lines.join('\n').slice(0, 2000),
    allowedMentions: { repliedUser: false, parse: [] },
  }).catch(() => {});
}