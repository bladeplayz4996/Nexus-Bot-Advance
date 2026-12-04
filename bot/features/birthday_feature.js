/**
 * Nexus — birthday_feature.js
 *
 * Daily birthday announcements. Runs once per guild per day via the scheduler.
 * Birthday data lives on User.birthday.{day, month} (no year needed).
 */

import { User } from '../../data/schemas/models/User.js';
import { getGuildConfig, updateGuildConfig } from '../global_addons/config_manager.js';
import { renderMessage, buildDiscordPayload } from '../global_addons/embed_renderer.js';
import { canManageRole } from '../global_addons/permission_guard.js';
import { logger } from '../global_addons/error_logger.js';

function todayUTC(now = new Date()) {
  return { day: now.getUTCDate(), month: now.getUTCMonth() + 1, dateKey: now.toISOString().slice(0, 10) };
}

export async function setBirthday(userId, day, month) {
  if (day < 1 || day > 31) throw new Error('Day must be 1–31.');
  if (month < 1 || month > 12) throw new Error('Month must be 1–12.');
  // Simple validity check for month+day combos
  const probe = new Date(Date.UTC(2023, month - 1, day));
  if (probe.getUTCMonth() + 1 !== month || probe.getUTCDate() !== day) {
    throw new Error('That date does not exist.');
  }
  return User.findOneAndUpdate(
    { userId },
    { $set: { 'birthday.day': day, 'birthday.month': month } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

export async function clearBirthday(userId) {
  return User.updateOne(
    { userId },
    { $set: { 'birthday.day': null, 'birthday.month': null } },
  );
}

export async function tick(client, now = new Date()) {
  const { day, month, dateKey } = todayUTC(now);

  const birthdayUsers = await User.find({
    'birthday.day': day,
    'birthday.month': month,
  }).lean();

  if (birthdayUsers.length === 0) return;

  const birthdayUserIds = new Set(birthdayUsers.map((u) => u.userId));

  for (const guild of client.guilds.cache.values()) {
    const doc = await getGuildConfig(guild.id).catch(() => null);
    const cfg = doc?.features?.birthdays;
    if (!cfg?.enabled) continue;
    if (doc.features.birthdays.config?.lastCheckDate === dateKey) continue;

    const channelId = cfg.config?.channelId;
    if (!channelId) continue;
    const channel = guild.channels.cache.get(channelId);
    if (!channel?.isTextBased?.()) continue;

    const roleId = cfg.config?.roleId;
    const role = roleId ? guild.roles.cache.get(roleId) : null;
    const bot = guild.members.me;

    for (const userId of birthdayUserIds) {
      const member = guild.members.cache.get(userId);
      if (!member) continue;

      if (role && bot && canManageRole(guild, bot, role) && !member.roles.cache.has(role.id)) {
        await member.roles.add(role.id, 'Birthday').catch(() => {});
      }

      const payload = cfg.config?.message ?? {
        content: '🎂 Happy birthday {birthday.user}!',
        embeds: [],
      };
      const ctx = {
        user: member.user,
        birthdayUser: member.user,
        guild,
        channel,
        botName: client.user?.username,
      };
      const { payload: resolved, validation } = renderMessage(payload, ctx, 'birthday');
      if (validation.valid) {
        await channel.send(buildDiscordPayload(resolved)).catch((err) =>
          logger.warn({ err, guildId: guild.id, userId }, 'Birthday announcement failed'),
        );
      }
    }

    await updateGuildConfig(guild.id, {
      'features.birthdays.config.lastCheckDate': dateKey,
    }).catch(() => {});
  }
}