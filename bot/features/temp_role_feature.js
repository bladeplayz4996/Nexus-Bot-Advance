/**
 * Nexus — temp_role_feature.js
 *
 * Grants roles for a duration, tracked in TempRole. The scheduler (see
 * feature_scheduler.js) expires them via tick().
 */

import { TempRole } from '../../data/schemas/models/TempRole.js';
import { canManageRole } from '../global_addons/permission_guard.js';
import { logger } from '../global_addons/error_logger.js';

const MAX_DURATION_MS = 30 * 24 * 3600_000;

export async function grantTempRole({ member, role, durationMs, grantedBy }) {
  if (!member || !role) throw new Error('member and role are required.');
  if (durationMs <= 0 || durationMs > MAX_DURATION_MS) {
    throw new Error(`Duration must be between 1ms and 30 days.`);
  }
  const bot = member.guild.members.me;
  if (!bot || !canManageRole(member.guild, bot, role)) {
    throw new Error('Nexus cannot manage that role (hierarchy).');
  }

  await member.roles.add(role.id, `Temp role (${Math.round(durationMs / 1000)}s)`);
  const expiresAt = new Date(Date.now() + durationMs);

  await TempRole.findOneAndUpdate(
    { guildId: member.guild.id, userId: member.id, roleId: role.id },
    { $set: { expiresAt, grantedBy: grantedBy ?? null } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  return expiresAt;
}

export async function revokeTempRole(guild, userId, roleId) {
  const entry = await TempRole.findOneAndDelete({ guildId: guild.id, userId, roleId });
  if (!entry) return false;
  const member = guild.members.cache.get(userId);
  if (member) await member.roles.remove(roleId, 'Temp role revoked').catch(() => {});
  return true;
}

export async function tick(client, now = Date.now()) {
  const due = await TempRole.find({ expiresAt: { $lte: new Date(now) } }).lean();
  for (const entry of due) {
    const guild = client.guilds.cache.get(entry.guildId);
    if (!guild) {
      // guild gone — cleanup entry
      await TempRole.deleteOne({ _id: entry._id }).catch(() => {});
      continue;
    }
    const member = guild.members.cache.get(entry.userId);
    if (member && member.roles.cache.has(entry.roleId)) {
      await member.roles.remove(entry.roleId, 'Temp role expired').catch((err) =>
        logger.warn({ err, guildId: guild.id, roleId: entry.roleId }, 'Temp role removal failed'),
      );
    }
    await TempRole.deleteOne({ _id: entry._id }).catch(() => {});
  }
}