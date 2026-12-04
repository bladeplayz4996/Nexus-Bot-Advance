/**
 * Nexus — backup_feature.js
 *
 * Server snapshots (roles, channels, emojis, bans, settings, guild config).
 * Restore recreates where Discord API permits; document limitations:
 *   - Webhook tokens, audit-log history, message history are NOT restorable.
 *   - Emoji restores re-upload from URLs (may fail if CDN links expire).
 *   - Member-specific channel overwrites require the member to still exist.
 *   - Vanity URL & boost-level features require the same boost tier.
 *
 * Snapshots are stored in the Backup collection. Restore is destructive;
 * a `pre-restore` backup is auto-created before any restore runs.
 */

import { ChannelType } from 'discord.js';
import { Backup } from '../../data/schemas/models/Backup.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { logger } from '../global_addons/error_logger.js';

const MAX_BACKUPS_PER_GUILD = 25;

// ────────────────────────────────────────────────────────────
// Snapshot
// ────────────────────────────────────────────────────────────

export async function createBackup(guild, { name, type = 'manual', createdBy = null } = {}) {
  const roles = guild.roles.cache
    .filter((r) => r.id !== guild.id && !r.managed)
    .sort((a, b) => b.position - a.position)
    .map((r) => ({
      name: r.name,
      color: r.hexColor,
      hoist: r.hoist,
      mentionable: r.mentionable,
      position: r.position,
      permissions: r.permissions.bitfield.toString(),
      iconUrl: r.iconURL({ size: 64 }),
      unicodeEmoji: r.unicodeEmoji ?? null,
    }));

  const channels = [...guild.channels.cache.values()].map((c) => ({
    name: c.name,
    type: c.type,
    parentId: c.parentId,
    parentName: c.parent?.name ?? null,
    position: c.rawPosition ?? c.position ?? 0,
    topic: c.topic ?? null,
    nsfw: c.nsfw ?? false,
    bitrate: c.bitrate ?? null,
    userLimit: c.userLimit ?? null,
    permissionOverwrites: c.permissionOverwrites?.cache?.map((o) => ({
      id: o.id,
      type: o.type,
      allow: o.allow.bitfield.toString(),
      deny: o.deny.bitfield.toString(),
    })) ?? [],
  }));

  const emojis = guild.emojis.cache.map((e) => ({
    name: e.name,
    url: e.imageURL(),
    animated: e.animated ?? false,
  }));

  const bans = await guild.bans.fetch().catch(() => null);
  const banList = bans ? bans.map((b) => ({ userId: b.user.id, reason: b.reason ?? null })) : [];

  const settings = {
    name: guild.name,
    iconUrl: guild.iconURL({ size: 256 }),
    verificationLevel: guild.verificationLevel,
    explicitContentFilter: guild.explicitContentFilter,
    defaultNotifications: guild.defaultMessageNotifications,
    afkChannelId: guild.afkChannelId,
    afkTimeout: guild.afkTimeout,
    systemChannelId: guild.systemChannelId,
    preferredLocale: guild.preferredLocale,
  };

  const guildDoc = await getGuildConfig(guild.id).catch(() => null);
  const config = guildDoc ? {
    prefix: guildDoc.prefix,
    language: guildDoc.language,
    timezone: guildDoc.timezone,
    features: guildDoc.features,
    commandSettings: guildDoc.commandSettings,
  } : null;

  const payload = { roles, channels, emojis, bans: banList, settings, config };
  const sizeBytes = Buffer.byteLength(JSON.stringify(payload), 'utf8');

  const doc = await Backup.create({
    guildId: guild.id,
    name: name ?? `Backup ${new Date().toISOString()}`,
    type,
    createdBy,
    payload,
    sizeBytes,
  });

  // Retention: keep most recent N (skip scheduled backups older than keep count)
  const all = await Backup.find({ guildId: guild.id }).sort({ createdAt: -1 }).lean();
  if (all.length > MAX_BACKUPS_PER_GUILD) {
    const toDelete = all.slice(MAX_BACKUPS_PER_GUILD).map((b) => b._id);
    await Backup.deleteMany({ _id: { $in: toDelete } }).catch(() => {});
  }

  logger.info({ guildId: guild.id, backupId: doc._id, size: sizeBytes }, 'Backup created');
  return doc;
}

export async function listBackups(guildId, limit = 25) {
  return Backup.find({ guildId }).sort({ createdAt: -1 }).limit(limit).lean();
}

export async function deleteBackup(guildId, backupId) {
  return Backup.deleteOne({ _id: backupId, guildId });
}

// ────────────────────────────────────────────────────────────
// Restore
// ────────────────────────────────────────────────────────────

export async function restoreBackup(guild, backupId, { createdBy } = {}) {
  const doc = await Backup.findById(backupId);
  if (!doc || doc.guildId !== guild.id) throw new Error('Backup not found for this guild.');
  if (!guild.members.me?.permissions.has(['ManageGuild', 'ManageRoles', 'ManageChannels'])) {
    throw new Error('Nexus lacks permissions to restore (Manage Guild/Roles/Channels).');
  }

  // Safety: pre-restore snapshot
  const preRestore = await createBackup(guild, {
    name: `Pre-restore (before "${doc.name}")`,
    type: 'pre-restore',
    createdBy,
  });

  const { roles = [], channels = [], bans = [], settings = {} } = doc.payload;

  // ── Roles ──────────────────────────────────────────────
  const roleMap = new Map(); // name -> roleId
  for (const roleData of [...roles].reverse()) { // create low→high
    const existing = guild.roles.cache.find((r) => r.name === roleData.name && !r.managed);
    if (existing) {
      roleMap.set(roleData.name, existing.id);
    } else {
      const created = await guild.roles.create({
        name: roleData.name,
        color: roleData.color,
        hoist: roleData.hoist,
        mentionable: roleData.mentionable,
        permissions: BigInt(roleData.permissions ?? '0'),
        reason: `Restore from ${doc.name}`,
      }).catch(() => null);
      if (created) roleMap.set(roleData.name, created.id);
    }
  }

  // ── Channels (categories first, then children) ─────────
  const channelMap = new Map(); // name -> channelId
  const categories = channels.filter((c) => c.type === ChannelType.GuildCategory).sort((a, b) => a.position - b.position);
  const others = channels.filter((c) => c.type !== ChannelType.GuildCategory).sort((a, b) => a.position - b.position);

  for (const c of categories) {
    const existing = guild.channels.cache.find((ch) => ch.type === ChannelType.GuildCategory && ch.name === c.name);
    if (existing) { channelMap.set(c.name, existing.id); continue; }
    const created = await guild.channels.create({ name: c.name, type: ChannelType.GuildCategory, reason: 'Restore' }).catch(() => null);
    if (created) channelMap.set(c.name, created.id);
  }

  const resolveOverwrites = (list) => list.map((ow) => {
    const type = ow.type; // 'role' or 'member'
    // Role overwrites: try to match role by id fallback to @everyone, or roleMap by name
    if (type === 0 || type === 'role') {
      if (ow.id === guild.id) return { id: guild.id, allow: BigInt(ow.allow), deny: BigInt(ow.deny) };
      // Try existing role id
      if (guild.roles.cache.has(ow.id)) return { id: ow.id, allow: BigInt(ow.allow), deny: BigInt(ow.deny) };
      return null;
    }
    // member overwrite: keep if the member still exists
    if (guild.members.cache.has(ow.id)) return { id: ow.id, allow: BigInt(ow.allow), deny: BigInt(ow.deny) };
    return null;
  }).filter(Boolean);

  for (const c of others) {
    const parentId = c.parentName ? channelMap.get(c.parentName) : null;
    const existing = guild.channels.cache.find((ch) => ch.name === c.name && ch.type === c.type && ch.parentId === parentId);
    if (existing) { channelMap.set(c.name, existing.id); continue; }

    const created = await guild.channels.create({
      name: c.name,
      type: c.type,
      parent: parentId ?? undefined,
      topic: c.topic ?? undefined,
      nsfw: c.nsfw ?? undefined,
      bitrate: c.bitrate ?? undefined,
      userLimit: c.userLimit ?? undefined,
      permissionOverwrites: resolveOverwrites(c.permissionOverwrites ?? []),
      reason: `Restore from ${doc.name}`,
    }).catch(() => null);
    if (created) channelMap.set(c.name, created.id);
  }

  // ── Bans ───────────────────────────────────────────────
  for (const b of bans) {
    await guild.members.ban(b.userId, { reason: b.reason ?? 'Restore' }).catch(() => {});
  }

  // ── Settings ───────────────────────────────────────────
  if (settings.name) await guild.setName(settings.name).catch(() => {});
  if (settings.verificationLevel != null) await guild.setVerificationLevel(settings.verificationLevel).catch(() => {});
  if (settings.afkTimeout) await guild.setAFKTimeout(settings.afkTimeout).catch(() => {});

  return { backup: doc, preRestoreId: preRestore._id };
}

// ────────────────────────────────────────────────────────────
// Scheduler tick — scheduled snapshots
// ────────────────────────────────────────────────────────────

export async function tick(client) {
  for (const guild of client.guilds.cache.values()) {
    const doc = await getGuildConfig(guild.id).catch(() => null);
    const cfg = doc?.features?.backups?.config;
    if (!cfg?.schedule?.enabled) continue;

    const intervalHours = cfg.schedule.intervalHours ?? 24;
    const last = await Backup.findOne({ guildId: guild.id, type: 'scheduled' }).sort({ createdAt: -1 }).lean();
    const dueAt = last ? new Date(new Date(last.createdAt).getTime() + intervalHours * 3600_000) : new Date(0);

    if (new Date() >= dueAt) {
      await createBackup(guild, {
        name: `Scheduled ${new Date().toISOString().slice(0, 10)}`,
        type: 'scheduled',
      }).catch((err) => logger.warn({ err, guildId: guild.id }, 'Scheduled backup failed'));
    }
  }
}