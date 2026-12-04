/**
 * Nexus — permit_feature.js
 *
 * Trusted users/roles + rescue keys. Cached per guild for hot lookups.
 */

import { Permit } from '../../data/schemas/models/Permit.js';
import { logger } from '../global_addons/error_logger.js';

const CACHE_TTL_MS = 60_000;
const cache = new Map(); // guildId -> { data, expiresAt }

async function load(guildId) {
  const now = Date.now();
  const hit = cache.get(guildId);
  if (hit && hit.expiresAt > now) return hit.data;

  const rows = await Permit.find({ guildId }).lean();
  const data = {
    users: new Set(rows.filter((r) => r.kind === 'user').map((r) => r.targetId)),
    roles: new Set(rows.filter((r) => r.kind === 'role').map((r) => r.targetId)),
    keys: new Set(rows.filter((r) => r.kind === 'rescue_key').map((r) => r.targetId)),
  };
  cache.set(guildId, { data, expiresAt: now + CACHE_TTL_MS });
  return data;
}

export async function isTrustedMember(guildId, member) {
  if (!member) return false;
  if (member.id === member.guild?.ownerId) return true;
  const data = await load(guildId);
  if (data.users.has(member.id)) return true;
  for (const roleId of member.roles.cache.keys()) {
    if (data.roles.has(roleId)) return true;
  }
  return false;
}

export async function isTrustedUser(guildId, userId) {
  const data = await load(guildId);
  return data.users.has(userId);
}

export async function isRescueKey(guildId, key) {
  const data = await load(guildId);
  return data.keys.has(key);
}

export async function addPermit({ guildId, kind, targetId, note, createdBy }) {
  if (!['user', 'role', 'rescue_key'].includes(kind)) throw new Error('Invalid permit kind.');
  const doc = await Permit.findOneAndUpdate(
    { guildId, kind, targetId },
    { $set: { note: note ?? '', createdBy: createdBy ?? null } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  cache.delete(guildId);
  return doc;
}

export async function removePermit({ guildId, kind, targetId }) {
  const res = await Permit.deleteOne({ guildId, kind, targetId });
  cache.delete(guildId);
  return res.deletedCount ?? 0;
}

export async function listPermits(guildId) {
  const rows = await Permit.find({ guildId }).lean();
  return rows;
}

export function invalidateGuild(guildId) {
  cache.delete(guildId);
}

void logger;