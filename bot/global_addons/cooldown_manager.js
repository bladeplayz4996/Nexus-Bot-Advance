/**
 * Nexus — cooldown_manager.js
 *
 * Centralized cooldown store. Keys are caller-defined, e.g.:
 *   economy:work:<guildId>:<userId>
 *   command:<name>:<guildId>:<userId>
 *   giveaway:join:<giveawayId>:<userId>
 *
 * Memory-only by design. Persisted cooldowns (e.g., daily rewards) are
 * stored in the database alongside the domain entity.
 */

const store = new Map(); // key -> expiresAtMs

/**
 * @returns {{ ready: boolean, remainingMs: number }}
 */
export function checkCooldown(key) {
  if (!key) throw new Error('cooldown key is required');
  const expiresAt = store.get(key);
  if (!expiresAt) return { ready: true, remainingMs: 0 };
  const now = Date.now();
  if (expiresAt <= now) {
    store.delete(key);
    return { ready: true, remainingMs: 0 };
  }
  return { ready: false, remainingMs: expiresAt - now };
}

/**
 * Starts (or restarts) the cooldown for `key`.
 * Passing durationMs <= 0 clears the entry.
 */
export function setCooldown(key, durationMs) {
  if (!key) throw new Error('cooldown key is required');
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    store.delete(key);
    return;
  }
  store.set(key, Date.now() + durationMs);
}

/**
 * Combines check + set. Returns { applied, remainingMs }.
 * If cooldown is still active, `applied` is false and `remainingMs` > 0.
 * If applied successfully, `applied` is true and `remainingMs` is 0.
 */
export function applyCooldown(key, durationMs) {
  const { ready, remainingMs } = checkCooldown(key);
  if (!ready) return { applied: false, remainingMs };
  setCooldown(key, durationMs);
  return { applied: true, remainingMs: 0 };
}

export function clearCooldown(key) {
  store.delete(key);
}

export function clearCooldownPrefix(prefix) {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

export function clearAllCooldowns() {
  store.clear();
}

/**
 * Human-readable remaining time: "45s", "2m 5s", "1h 3m", "2d".
 */
export function formatRemaining(ms) {
  if (!ms || ms <= 0) return '0s';
  const s = Math.ceil(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rs = s % 60;
  if (m < 60) return rs ? `${m}m ${rs}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  if (h < 24) return rm ? `${h}h ${rm}m` : `${h}h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh ? `${d}d ${rh}h` : `${d}d`;
}

// Periodic sweep so unused keys do not accumulate.
const sweepInterval = setInterval(() => {
  const now = Date.now();
  for (const [key, expiresAt] of store) {
    if (expiresAt <= now) store.delete(key);
  }
}, 60_000);
sweepInterval.unref?.();