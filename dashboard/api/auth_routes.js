/**
 * Nexus — auth_routes.js
 *
 *   GET  /api/auth/login     — redirect to Discord authorize URL
 *   GET  /api/auth/callback  — handle code exchange + session creation
 *   POST /api/auth/logout    — destroy session (CSRF-protected)
 *   GET  /api/auth/me        — current user + session summary
 *
 * Security model:
 *   - `state` parameter prevents CSRF on the OAuth flow itself.
 *   - Session ID is regenerated after login (fixation prevention).
 *   - OAuth tokens never leave the server — frontend only receives user + guilds.
 *   - Every login / logout is written to AuditLog.
 */

import { randomBytes } from 'node:crypto';
import express from 'express';
import {
  buildAuthorizeUrl, exchangeCode, fetchUser, fetchUserGuilds,
} from './discord_oauth.js';
import { requireAuth } from './middleware/auth.js';
import { logger, auditAction } from '../../bot/global_addons/error_logger.js';

const router = express.Router();

function dashboardRedirect(res, suffix = '') {
  const base = process.env.DASHBOARD_URL ?? '/';
  const target = suffix ? `${base.replace(/\/$/, '')}${suffix}` : base;
  res.redirect(target);
}

// ────────────────────────────────────────────────────────────
// GET /api/auth/login
// ────────────────────────────────────────────────────────────

router.get('/login', (req, res) => {
  const state = randomBytes(24).toString('hex');
  req.session.oauthState = state;
  const rawReturnTo = typeof req.query.return_to === 'string' ? req.query.return_to : '/';
  req.session.oauthReturnTo = rawReturnTo.startsWith('/') ? rawReturnTo : '/';

  const url = buildAuthorizeUrl(state);
  res.redirect(url);
});

// ────────────────────────────────────────────────────────────
// GET /api/auth/callback
// ────────────────────────────────────────────────────────────

router.get('/callback', async (req, res) => {
  const { code, state, error } = req.query;

  if (error) {
    logger.warn({ error }, 'OAuth denied by user or Discord');
    return dashboardRedirect(res, '/?auth=denied');
  }
  if (!code || !state) {
    return dashboardRedirect(res, '/?auth=missing_params');
  }
  if (!req.session?.oauthState || state !== req.session.oauthState) {
    logger.warn({ userId: req.session?.userId }, 'OAuth state mismatch — rejecting callback');
    return dashboardRedirect(res, '/?auth=bad_state');
  }

  const returnTo = req.session.oauthReturnTo ?? '/';
  delete req.session.oauthState;
  delete req.session.oauthReturnTo;

  try {
    const tokenData = await exchangeCode(code);
    const [user, guilds] = await Promise.all([
      fetchUser(tokenData.access_token),
      fetchUserGuilds(tokenData.access_token),
    ]);

    // Session fixation defense: regenerate before storing authenticated data.
    await new Promise((resolve, reject) => {
      req.session.regenerate((err) => (err ? reject(err) : resolve()));
    });

    req.session.userId = user.id;
    req.session.user = {
      id: user.id,
      username: user.username,
      globalName: user.global_name ?? null,
      discriminator: user.discriminator ?? '0',
      avatar: user.avatar,
    };
    req.session.accessToken = tokenData.access_token;
    req.session.refreshToken = tokenData.refresh_token;
    req.session.accessTokenExpiresAt = Date.now() + (tokenData.expires_in ?? 604_800) * 1000;
    req.session.guilds = guilds.map((g) => ({
      id: g.id,
      name: g.name,
      icon: g.icon,
      owner: !!g.owner,
      permissions: g.permissions,
      features: g.features ?? [],
    }));

    auditAction({
      userId: user.id,
      userTag: user.username,
      source: 'dashboard',
      action: 'auth.login',
      ip: req.ip,
      metadata: { guildCount: guilds.length, scope: tokenData.scope },
    }).catch(() => {});

    logger.info({ userId: user.id, guildCount: guilds.length }, 'Dashboard login success');
    dashboardRedirect(res, returnTo);
  } catch (err) {
    logger.error({ err }, 'OAuth callback failed');
    dashboardRedirect(res, '/?auth=error');
  }
});

// ────────────────────────────────────────────────────────────
// POST /api/auth/logout
// ────────────────────────────────────────────────────────────

router.post('/logout', (req, res) => {
  const userId = req.session?.userId;
  const userTag = req.session?.user?.username;

  req.session.destroy((err) => {
    if (err) logger.warn({ err }, 'Session destroy failed');
    res.clearCookie('nexus.sid');
    res.clearCookie('nexus.csrf');

    if (userId) {
      auditAction({
        userId,
        userTag: userTag ?? '',
        source: 'dashboard',
        action: 'auth.logout',
        ip: req.ip,
      }).catch(() => {});
    }

    res.json({ ok: true });
  });
});

// ────────────────────────────────────────────────────────────
// GET /api/auth/me
// ────────────────────────────────────────────────────────────

router.get('/me', requireAuth, (req, res) => {
  res.json({
    authenticated: true,
    user: req.session.user,
    guildCount: req.session.guilds?.length ?? 0,
    expiresAt: req.session.cookie?.expires ?? null,
  });
});

export default router;