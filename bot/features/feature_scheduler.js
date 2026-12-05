/**
 * Nexus — feature_scheduler.js
 *
 * Jobs:
 *   - giveaways       : every 15 s
 *   - calendar        : every 60 s
 *   - temp roles      : every 30 s
 *   - auto purge      : every 5 m
 *   - verification    : every 2 m
 *   - backups         : every 15 m
 *   - social feeds    : every 5 m
 *   - stat channels   : every 5 m  (per-channel throttle inside the feature)
 *   - birthdays       : every 60 m
 */

import { Giveaway } from '../../data/schemas/models/Giveaway.js';
import { endGiveaway } from './giveaway_feature.js';
import { tick as calendarTick } from './calendar_feature.js';
import { tick as tempRoleTick } from './temp_role_feature.js';
import { tick as birthdayTick } from './birthday_feature.js';
import { tick as autoPurgeTick } from './auto_purge_feature.js';
import { tick as verificationTick } from './verification_feature.js';
import { tick as backupTick } from './backup_feature.js';
import { tick as socialFeedsTick } from './social_feeds_feature.js';
import { tick as statChannelsTick } from './stat_channels_feature.js';
import { reconcileTempChannels } from './temp_voice_feature.js';
import { upsertSnapshot } from '../../data/schemas/snapshot_sync.js';
import { logger, logError } from '../global_addons/error_logger.js';

let timers = [];

async function wrap(name, fn) {
  try { await fn(); } catch (error) { logError(error, { action: `scheduler.${name}` }); }
}

async function runGiveaways(client) {
  const due = await Giveaway.find({ status: 'active', endsAt: { $lte: new Date() } }).lean();
  for (const g of due) {
    const doc = await Giveaway.findById(g._id);
    if (doc) await endGiveaway(doc, { client });
  }
}

async function refreshAllSnapshots(client) {
  for (const guild of client.guilds.cache.values()) {
    await upsertSnapshot(guild);
  }
}

export function startScheduler(client) {
  stopScheduler();
  logger.info('Feature scheduler started');

  reconcileTempChannels(client).catch(() => {});

  timers.push(setInterval(() => wrap('giveaways', () => runGiveaways(client)), 15_000));
  timers.push(setInterval(() => wrap('calendar', () => calendarTick(client)), 60_000));
  timers.push(setInterval(() => wrap('tempRoles', () => tempRoleTick(client)), 30_000));
  timers.push(setInterval(() => wrap('autoPurge', () => autoPurgeTick(client)), 5 * 60_000));
  timers.push(setInterval(() => wrap('verification', () => verificationTick(client)), 2 * 60_000));
  timers.push(setInterval(() => wrap('backups', () => backupTick(client)), 15 * 60_000));
  timers.push(setInterval(() => wrap('socialFeeds', () => socialFeedsTick(client)), 5 * 60_000));
  timers.push(setInterval(() => wrap('statChannels', () => statChannelsTick(client)), 5 * 60_000));
  timers.push(setInterval(() => wrap('birthdays', () => birthdayTick(client)), 60 * 60_000));
  timers.push(setInterval(() => wrap('snapshots', () => refreshAllSnapshots(client)), 30 * 60_000));

  wrap('giveaways', () => runGiveaways(client));
  wrap('calendar', () => calendarTick(client));
  wrap('tempRoles', () => tempRoleTick(client));
  wrap('socialFeeds', () => socialFeedsTick(client));
  wrap('statChannels', () => statChannelsTick(client));

  timers.forEach((t) => t.unref?.());
}

export function stopScheduler() {
  timers.forEach((t) => clearInterval(t));
  timers = [];
}