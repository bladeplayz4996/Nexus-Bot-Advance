/**
 * Nexus — economy_feature.js
 *
 * Every wallet/bank mutation routes through this module. Operations are
 * atomic single-doc updates whenever possible; multi-document operations
 * (transfers, shop purchases) use compensating rollback on failure.
 *
 * Config (features.economy.config):
 *   currencyName, currencySymbol, startingWallet, startingBank, bankCapacity
 *   cooldowns: { work, daily, crime, rob, hunt, fish }  (ms)
 *   work:  { min, max }
 *   daily: { amount, streakBonus }
 *   crime: { min, max, failChance, fineMin, fineMax }
 *   rob:   { successChance, minTargetWallet, fineMin, fineMax }
 *   hunt:  { min, max }
 *   fish:  { min, max }
 */

import { Economy } from '../../data/schemas/models/Economy.js';
import { Transaction } from '../../data/schemas/models/Transaction.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { logger } from '../global_addons/error_logger.js';

// ────────────────────────────────────────────────────────────
// Config helpers
// ────────────────────────────────────────────────────────────

const DEFAULT_CONFIG = {
  currencyName: 'Nexus Echo',
  currencySymbol: '♏',
  startingWallet: 100,
  startingBank: 0,
  bankCapacity: 10_000,
  cooldowns: {
    work: 3_600_000,
    daily: 86_400_000,
    crime: 7_200_000,
    rob: 3_600_000,
    hunt: 1_800_000,
    fish: 1_800_000,
  },
  work: { min: 50, max: 250 },
  daily: { amount: 500, streakBonus: 150 },
  crime: { min: 150, max: 800, failChance: 0.4, fineMin: 50, fineMax: 400 },
  rob: { successChance: 0.45, minTargetWallet: 100, fineMin: 100, fineMax: 500 },
  hunt: { min: 20, max: 180 },
  fish: { min: 15, max: 220 },
};

export async function getEconomyConfig(guildId) {
  const doc = await getGuildConfig(guildId).catch(() => null);
  const cfg = doc?.features?.economy?.config ?? {};
  return {
    ...DEFAULT_CONFIG,
    ...cfg,
    cooldowns: { ...DEFAULT_CONFIG.cooldowns, ...(cfg.cooldowns ?? {}) },
    work: { ...DEFAULT_CONFIG.work, ...(cfg.work ?? {}) },
    daily: { ...DEFAULT_CONFIG.daily, ...(cfg.daily ?? {}) },
    crime: { ...DEFAULT_CONFIG.crime, ...(cfg.crime ?? {}) },
    rob: { ...DEFAULT_CONFIG.rob, ...(cfg.rob ?? {}) },
    hunt: { ...DEFAULT_CONFIG.hunt, ...(cfg.hunt ?? {}) },
    fish: { ...DEFAULT_CONFIG.fish, ...(cfg.fish ?? {}) },
  };
}

// ────────────────────────────────────────────────────────────
// Account bootstrap
// ────────────────────────────────────────────────────────────

export async function getOrCreateAccount(guildId, userId) {
  const existing = await Economy.findOne({ guildId, userId });
  if (existing) return existing;

  const cfg = await getEconomyConfig(guildId);
  return Economy.findOneAndUpdate(
    { guildId, userId },
    {
      $setOnInsert: {
        guildId,
        userId,
        wallet: cfg.startingWallet,
        bank: cfg.startingBank,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

// ────────────────────────────────────────────────────────────
// Generic credit / debit (with ledger entry)
// ────────────────────────────────────────────────────────────

export async function credit({ guildId, userId, amount, type, reason = null, metadata = {} }) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Credit amount must be positive.');
  await getOrCreateAccount(guildId, userId);
  const updated = await Economy.findOneAndUpdate(
    { guildId, userId },
    { $inc: { wallet: amount, 'stats.totalEarned': amount } },
    { new: true },
  );
  await Transaction.create({
    guildId,
    userId,
    type,
    amount,
    balanceBefore: updated.wallet - amount,
    balanceAfter: updated.wallet,
    reason,
    metadata,
  }).catch((err) => logger.warn({ err }, 'Transaction log write failed'));
  return updated;
}

export async function debit({ guildId, userId, amount, type, reason = null, metadata = {} }) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Debit amount must be positive.');
  const updated = await Economy.findOneAndUpdate(
    { guildId, userId, wallet: { $gte: amount } },
    { $inc: { wallet: -amount } },
    { new: true },
  );
  if (!updated) throw new Error('Insufficient wallet funds.');
  await Transaction.create({
    guildId,
    userId,
    type,
    amount: -amount,
    balanceBefore: updated.wallet + amount,
    balanceAfter: updated.wallet,
    reason,
    metadata,
  }).catch((err) => logger.warn({ err }, 'Transaction log write failed'));
  return updated;
}

// ────────────────────────────────────────────────────────────
// Bank
// ────────────────────────────────────────────────────────────

export async function deposit({ guildId, userId, amount }) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Deposit amount must be positive.');
  const cfg = await getEconomyConfig(guildId);
  const account = await getOrCreateAccount(guildId, userId);
  const room = Math.max(0, cfg.bankCapacity - (account.bank ?? 0));
  if (room === 0) throw new Error('Your bank is full.');
  const toDeposit = Math.min(amount, room);

  const updated = await Economy.findOneAndUpdate(
    { guildId, userId, wallet: { $gte: toDeposit }, bank: { $lte: cfg.bankCapacity - toDeposit } },
    { $inc: { wallet: -toDeposit, bank: toDeposit } },
    { new: true },
  );
  if (!updated) throw new Error('Insufficient wallet funds or bank capacity exceeded.');

  await Transaction.create({
    guildId,
    userId,
    type: 'transfer',
    amount: toDeposit,
    balanceBefore: account.wallet,
    balanceAfter: updated.wallet,
    reason: 'Bank deposit',
    metadata: { toBank: true },
  }).catch(() => {});

  return { deposited: toDeposit, capped: toDeposit < amount, account: updated };
}

export async function withdraw({ guildId, userId, amount }) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Withdraw amount must be positive.');
  const updated = await Economy.findOneAndUpdate(
    { guildId, userId, bank: { $gte: amount } },
    { $inc: { wallet: amount, bank: -amount } },
    { new: true },
  );
  if (!updated) throw new Error('Insufficient bank funds.');
  await Transaction.create({
    guildId,
    userId,
    type: 'transfer',
    amount: -amount,
    balanceBefore: updated.wallet + amount,
    balanceAfter: updated.wallet,
    reason: 'Bank withdraw',
    metadata: { fromBank: true },
  }).catch(() => {});
  return updated;
}

// ────────────────────────────────────────────────────────────
// Transfer (compensating rollback)
// ────────────────────────────────────────────────────────────

export async function transfer({ guildId, fromUserId, toUserId, amount }) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Transfer amount must be positive.');
  if (fromUserId === toUserId) throw new Error('Cannot transfer to yourself.');

  const sender = await Economy.findOneAndUpdate(
    { guildId, userId: fromUserId, wallet: { $gte: amount } },
    { $inc: { wallet: -amount } },
    { new: true },
  );
  if (!sender) throw new Error('Insufficient wallet funds.');

  try {
    const receiver = await Economy.findOneAndUpdate(
      { guildId, userId: toUserId },
      { $inc: { wallet: amount }, $setOnInsert: { guildId, userId: toUserId } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    await Promise.all([
      Transaction.create({
        guildId, userId: fromUserId, type: 'transfer', amount: -amount,
        fromUserId, toUserId,
        balanceBefore: sender.wallet + amount, balanceAfter: sender.wallet,
        reason: 'Wallet transfer',
      }),
      Transaction.create({
        guildId, userId: toUserId, type: 'transfer', amount,
        fromUserId, toUserId,
        balanceBefore: receiver.wallet - amount, balanceAfter: receiver.wallet,
        reason: 'Wallet transfer',
      }),
    ]).catch(() => {});

    return { sender, receiver };
  } catch (err) {
    await Economy.updateOne({ guildId, userId: fromUserId }, { $inc: { wallet: amount } }).catch(() => {});
    throw err;
  }
}

// ────────────────────────────────────────────────────────────
// Cooldown-aware earning (atomic on single doc)
// ────────────────────────────────────────────────────────────

function cooldownCutoff(cooldownMs) {
  return Date.now() - cooldownMs;
}

async function onCooldownError(guildId, userId, key, cooldownMs) {
  const acct = await Economy.findOne({ guildId, userId }).lean();
  const last = acct?.cooldowns?.[key] ?? 0;
  const remaining = Math.max(0, last + cooldownMs - Date.now());
  throw Object.assign(new Error('On cooldown'), { remaining, cooldownKey: key });
}

async function earnWithCooldown({ guildId, userId, key, cooldownMs, amount, type, metadata = {} }) {
  const cutoff = cooldownCutoff(cooldownMs);
  await getOrCreateAccount(guildId, userId);
  const updated = await Economy.findOneAndUpdate(
    {
      guildId,
      userId,
      $or: [
        { [`cooldowns.${key}`]: { $exists: false } },
        { [`cooldowns.${key}`]: { $lt: cutoff } },
      ],
    },
    {
      $set: { [`cooldowns.${key}`]: Date.now() },
      $inc: { wallet: amount, 'stats.totalEarned': amount },
    },
    { new: true },
  );
  if (!updated) await onCooldownError(guildId, userId, key, cooldownMs);

  await Transaction.create({
    guildId, userId, type, amount,
    balanceBefore: updated.wallet - amount,
    balanceAfter: updated.wallet,
    metadata,
  }).catch(() => {});

  return updated;
}

async function spendWithCooldown({ guildId, userId, key, cooldownMs, amount, type, metadata = {} }) {
  const cutoff = cooldownCutoff(cooldownMs);
  const updated = await Economy.findOneAndUpdate(
    {
      guildId, userId,
      wallet: { $gte: amount },
      $or: [
        { [`cooldowns.${key}`]: { $exists: false } },
        { [`cooldowns.${key}`]: { $lt: cutoff } },
      ],
    },
    {
      $set: { [`cooldowns.${key}`]: Date.now() },
      $inc: { wallet: -amount },
    },
    { new: true },
  );
  if (updated) {
    await Transaction.create({
      guildId, userId, type, amount: -amount,
      balanceBefore: updated.wallet + amount,
      balanceAfter: updated.wallet,
      metadata,
    }).catch(() => {});
    return updated;
  }
  // Determine why it failed
  const acct = await Economy.findOne({ guildId, userId }).lean();
  const last = acct?.cooldowns?.[key] ?? 0;
  const remaining = Math.max(0, last + cooldownMs - Date.now());
  if (remaining > 0) throw Object.assign(new Error('On cooldown'), { remaining, cooldownKey: key });
  throw new Error('Insufficient wallet funds.');
}

// ────────────────────────────────────────────────────────────
// Work / Daily / Crime / Hunt / Fish
// ────────────────────────────────────────────────────────────

const rnd = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

export async function doWork(guildId, userId) {
  const cfg = await getEconomyConfig(guildId);
  const amount = rnd(cfg.work.min, cfg.work.max);
  const account = await earnWithCooldown({
    guildId, userId,
    key: 'work',
    cooldownMs: cfg.cooldowns.work,
    amount, type: 'work',
  });
  return { amount, account, cooldownMs: cfg.cooldowns.work };
}

export async function doDaily(guildId, userId) {
  const cfg = await getEconomyConfig(guildId);
  const account = await getOrCreateAccount(guildId, userId);
  const last = account.cooldowns?.daily ?? 0;
  const cooldownMs = cfg.cooldowns.daily;
  const now = Date.now();

  if (last && now - last < cooldownMs) {
    throw Object.assign(new Error('On cooldown'), { remaining: last + cooldownMs - now });
  }

  const prevStreak = account.stats?.dailyStreak ?? 0;
  const withinStreakWindow = last && now - last < cooldownMs * 2;
  const newStreak = withinStreakWindow ? prevStreak + 1 : 1;
  const amount = cfg.daily.amount + Math.max(0, newStreak - 1) * cfg.daily.streakBonus;

  const updated = await Economy.findOneAndUpdate(
    {
      guildId, userId,
      $or: [
        { 'cooldowns.daily': { $exists: false } },
        { 'cooldowns.daily': { $lt: now - cooldownMs } },
      ],
    },
    {
      $set: {
        'cooldowns.daily': now,
        'stats.dailyStreak': newStreak,
      },
      $inc: { wallet: amount, 'stats.totalEarned': amount },
    },
    { new: true },
  );
  if (!updated) await onCooldownError(guildId, userId, 'daily', cooldownMs);

  const best = Math.max(updated.stats?.dailyBest ?? 0, newStreak);
  if (best > (updated.stats?.dailyBest ?? 0)) {
    await Economy.updateOne({ guildId, userId }, { $set: { 'stats.dailyBest': best } }).catch(() => {});
  }

  await Transaction.create({
    guildId, userId, type: 'daily', amount,
    balanceBefore: updated.wallet - amount,
    balanceAfter: updated.wallet,
    metadata: { streak: newStreak },
  }).catch(() => {});

  return { amount, streak: newStreak, account: updated };
}

export async function doCrime(guildId, userId) {
  const cfg = await getEconomyConfig(guildId);
  const cutoff = cooldownCutoff(cfg.cooldowns.crime);
  const amount = rnd(cfg.crime.min, cfg.crime.max);
  const fine = rnd(cfg.crime.fineMin, cfg.crime.fineMax);
  const isFail = Math.random() < cfg.crime.failChance;

  // Apply cooldown atomically; the outcome decides credit vs debit
  await getOrCreateAccount(guildId, userId);
  const locked = await Economy.findOneAndUpdate(
    {
      guildId, userId,
      $or: [
        { 'cooldowns.crime': { $exists: false } },
        { 'cooldowns.crime': { $lt: cutoff } },
      ],
    },
    { $set: { 'cooldowns.crime': Date.now() } },
    { new: true },
  );
  if (!locked) await onCooldownError(guildId, userId, 'crime', cfg.cooldowns.crime);

  if (isFail) {
    const fine2 = Math.min(fine, locked.wallet);
    await Economy.updateOne(
      { guildId, userId },
      { $inc: { wallet: -fine2, 'stats.crimesLost': 1 } },
    );
    await Transaction.create({
      guildId, userId, type: 'fine', amount: -fine2,
      balanceBefore: locked.wallet, balanceAfter: locked.wallet - fine2,
      metadata: { crime: true },
    }).catch(() => {});
    return { success: false, fine: fine2, account: locked };
  }

  await Economy.updateOne(
    { guildId, userId },
    { $inc: { wallet: amount, 'stats.totalEarned': amount, 'stats.crimesWon': 1 } },
  );
  await Transaction.create({
    guildId, userId, type: 'crime', amount,
    balanceBefore: locked.wallet, balanceAfter: locked.wallet + amount,
    metadata: { crime: true },
  }).catch(() => {});
  return { success: true, amount, account: locked };
}

export async function doHunt(guildId, userId) {
  const cfg = await getEconomyConfig(guildId);
  const amount = rnd(cfg.hunt.min, cfg.hunt.max);
  const account = await earnWithCooldown({
    guildId, userId, key: 'hunt',
    cooldownMs: cfg.cooldowns.hunt,
    amount, type: 'hunt',
  });
  return { amount, account, cooldownMs: cfg.cooldowns.hunt };
}

export async function doFish(guildId, userId) {
  const cfg = await getEconomyConfig(guildId);
  const amount = rnd(cfg.fish.min, cfg.fish.max);
  const account = await earnWithCooldown({
    guildId, userId, key: 'fish',
    cooldownMs: cfg.cooldowns.fish,
    amount, type: 'fish',
  });
  return { amount, account, cooldownMs: cfg.cooldowns.fish };
}

// ────────────────────────────────────────────────────────────
// Rob
// ────────────────────────────────────────────────────────────

export async function doRob({ guildId, robberId, targetId }) {
  if (robberId === targetId) throw new Error('You cannot rob yourself.');
  const cfg = await getEconomyConfig(guildId);
  const cutoff = cooldownCutoff(cfg.cooldowns.rob);

  const target = await Economy.findOne({ guildId, userId: targetId }).lean();
  if (!target) throw new Error('Your target does not have an account.');
  if ((target.wallet ?? 0) < cfg.rob.minTargetWallet) {
    throw new Error(`Your target's wallet must hold at least ${cfg.rob.minTargetWallet}.`);
  }

  await getOrCreateAccount(guildId, robberId);
  const locked = await Economy.findOneAndUpdate(
    {
      guildId, userId: robberId,
      $or: [
        { 'cooldowns.rob': { $exists: false } },
        { 'cooldowns.rob': { $lt: cutoff } },
      ],
    },
    { $set: { 'cooldowns.rob': Date.now() } },
    { new: true },
  );
  if (!locked) await onCooldownError(guildId, robberId, 'rob', cfg.cooldowns.rob);

  const success = Math.random() < cfg.rob.successChance;

  if (!success) {
    const fine = Math.min(rnd(cfg.rob.fineMin, cfg.rob.fineMax), locked.wallet);
    await Economy.updateOne(
      { guildId, userId: robberId },
      { $inc: { wallet: -fine, 'stats.robsLost': 1 } },
    );
    await Transaction.create({
      guildId, userId: robberId, type: 'fine', amount: -fine,
      balanceBefore: locked.wallet, balanceAfter: locked.wallet - fine,
      metadata: { robFailed: true, targetId },
    }).catch(() => {});
    return { success: false, fine };
  }

  const stolen = Math.min(Math.floor(target.wallet * 0.3), target.wallet);
  if (stolen <= 0) return { success: true, amount: 0 };

  // Move stolen from target to robber, guarding against simultaneous depletion
  const drained = await Economy.findOneAndUpdate(
    { guildId, userId: targetId, wallet: { $gte: stolen } },
    { $inc: { wallet: -stolen } },
    { new: true },
  );
  if (!drained) {
    throw new Error('Your target moved their wallet before the robbery completed.');
  }

  try {
    await Economy.updateOne(
      { guildId, userId: robberId },
      { $inc: { wallet: stolen, 'stats.totalEarned': stolen, 'stats.robsWon': 1 } },
    );
    await Promise.all([
      Transaction.create({
        guildId, userId: robberId, type: 'rob', amount: stolen,
        balanceBefore: locked.wallet, balanceAfter: locked.wallet + stolen,
        metadata: { targetId },
      }),
      Transaction.create({
        guildId, userId: targetId, type: 'rob', amount: -stolen,
        balanceBefore: drained.wallet + stolen, balanceAfter: drained.wallet,
        metadata: { robberId },
      }),
    ]).catch(() => {});
  } catch (err) {
    await Economy.updateOne({ guildId, userId: targetId }, { $inc: { wallet: stolen } }).catch(() => {});
    throw err;
  }

  return { success: true, amount: stolen };
}

// ────────────────────────────────────────────────────────────
// Gambling (slots / flip / bet)
// ────────────────────────────────────────────────────────────

async function playGame({ guildId, userId, bet, payout, type }) {
  if (!Number.isFinite(bet) || bet <= 0) throw new Error('Bet must be positive.');
  const debited = await Economy.findOneAndUpdate(
    { guildId, userId, wallet: { $gte: bet } },
    { $inc: { wallet: -bet } },
    { new: true },
  );
  if (!debited) throw new Error('Insufficient funds.');

  if (payout > 0) {
    await Economy.updateOne(
      { guildId, userId },
      { $inc: { wallet: payout, 'stats.totalEarned': payout } },
    ).catch(async () => {
      // Fallback ledger entry if update fails
      logger.warn({ guildId, userId, payout }, 'Payout credit failed');
    });
  }
  await Transaction.create({
    guildId, userId, type, amount: payout - bet,
    balanceBefore: debited.wallet + bet,
    balanceAfter: debited.wallet + payout,
    metadata: { bet, payout },
  }).catch(() => {});

  return { wallet: debited.wallet + payout, bet, payout };
}

const SLOT_SYMBOLS = ['🍒', '🍋', '🍇', '💎', '🔔', '⭐'];

export async function playSlots({ guildId, userId, bet }) {
  const reels = [
    SLOT_SYMBOLS[rnd(0, SLOT_SYMBOLS.length - 1)],
    SLOT_SYMBOLS[rnd(0, SLOT_SYMBOLS.length - 1)],
    SLOT_SYMBOLS[rnd(0, SLOT_SYMBOLS.length - 1)],
  ];
  const allSame = reels[0] === reels[1] && reels[1] === reels[2];
  const twoSame = !allSame && (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]);

  let multiplier = 0;
  if (allSame && reels[0] === '💎') multiplier = 10;
  else if (allSame) multiplier = 5;
  else if (twoSame) multiplier = 2;

  const payout = Math.floor(bet * multiplier);
  const result = await playGame({ guildId, userId, bet, payout, type: 'bet' });
return { reels, multiplier, ...result };
}

export async function playFlip({ guildId, userId, bet, choice }) {
  if (!['heads', 'tails'].includes(choice)) throw new Error('Choose heads or tails.');
  const result = Math.random() < 0.5 ? 'heads' : 'tails';
  const won = result === choice;
  const payout = won ? bet * 2 : 0;
  const game = await playGame({ guildId, userId, bet, payout, type: 'bet' });
  return { result, choice, won, ...game };
}

export async function playBet({ guildId, userId, bet }) {
  const playerRoll = rnd(1, 6);
  const houseRoll = rnd(1, 6);
  let payout = 0;
  if (playerRoll > houseRoll) payout = bet * 2;
  else if (playerRoll === houseRoll) payout = bet;
  const game = await playGame({ guildId, userId, bet, payout, type: 'bet' });
  return { playerRoll, houseRoll, ...game };
}

// ────────────────────────────────────────────────────────────
// Leaderboard
// ────────────────────────────────────────────────────────────

export async function getEconomyLeaderboard(guildId, limit = 10) {
  return Economy.aggregate([
    { $match: { guildId } },
    { $addFields: { total: { $add: ['$wallet', '$bank'] } } },
    { $sort: { total: -1 } },
    { $limit: limit },
  ]);
}
