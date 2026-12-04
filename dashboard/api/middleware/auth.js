/**
 * Nexus — auth middleware
 *
 * attachSession    — transparently refreshes the access token when near expiry;
 *                    destroys the session if refresh fails (forces re-login)
 * requireAuth      — 401 JSON if not authenticated
 */

import { refreshToken } from '../discord_oauth.js';
import { logger } from '../../../bot/global_addons/error_logger.js';

const REFRESH_MARGIN_MS = 5 * 60 * 1000; // refresh 5 min before expiry

export async function attachSession(req, _res, next) {
  if (!req.session?.userId) return next();

  const expiresAt = req.session.accessTokenExpiresAt ?? 0;
  if (Date.now() < expiresAt - REFRESH_MARGIN_MS) return next();

  if (!req.session.refreshToken) {
    return req.session.destroy(() => next());
  }

  try {
    const data = await refreshToken(req.session.refreshToken);
    req.session.accessToken = data.access_token;
    if (data.refresh_token) req.session.refreshToken = data.refresh_token;
    req.session.accessTokenExpiresAt = Date.now() + (data.expires_in ?? 604_800) * 1000;
    logger.debug({ userId: req.session.userId }, 'OAuth access token refreshed');
    next();
  } catch (err) {
    logger.warn({ err, userId: req.session.userId }, 'OAuth token refresh failed — session invalidated');
    req.session.destroy(() => next());
  }
}

export function requireAuth(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: 'unauthenticated', message: 'Login required.' });
  }
  next();
}