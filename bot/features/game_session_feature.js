/**
 * Nexus — game_session_feature.js
 *
 * In-memory session manager for interactive mini-games. Every game session
 * lives for at most 5 minutes and is keyed by a short nanoid. Custom IDs are
 * routed by the interactionCreate handler via `game:` prefix.
 */

import { randomBytes } from 'node:crypto';

const SESSION_TTL_MS = 5 * 60_000;

const sessions = new Map(); // sessionId -> { type, guildId, channelId, messageId, players, state, createdAt, timeout }

function genId() {
  return randomBytes(6).toString('hex');
}

export function createSession({ type, guildId, channelId, messageId = null, players = [], state = {} }) {
  const id = genId();
  const timeout = setTimeout(() => sessions.delete(id), SESSION_TTL_MS);
  timeout.unref?.();
  sessions.set(id, {
    id,
    type,
    guildId,
    channelId,
    messageId,
    players,
    state,
    createdAt: Date.now(),
    timeout,
  });
  return id;
}

export function getSession(id) {
  return sessions.get(id) ?? null;
}

export function setMessageId(id, messageId) {
  const session = sessions.get(id);
  if (session) session.messageId = messageId;
}

export function updateSession(id, patch) {
  const session = sessions.get(id);
  if (!session) return null;
  Object.assign(session.state, patch.state ?? {});
  Object.assign(session, patch.session ?? {});
  return session;
}

export function endSession(id) {
  const s = sessions.get(id);
  if (!s) return;
  clearTimeout(s.timeout);
  sessions.delete(id);
}

export function sessionExists(id) {
  return sessions.has(id);
}