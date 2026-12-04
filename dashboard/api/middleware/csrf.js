/**
 * Nexus — CSRF middleware
 *
 * Double-submit cookie pattern via csrf-csrf v3:
 *   - GET /api/csrf-token issues a token AND sets an HTTP-only cookie.
 *   - State-changing requests must carry the token in `X-CSRF-Token`.
 *   - Server compares header token against cookie token (HMAC-signed with SESSION_SECRET).
 *
 * The token itself is exposed via JSON so the frontend can store it in memory;
 * it is never persisted to localStorage.
 */

import { doubleCsrf } from 'csrf-csrf';

const isProd = process.env.NODE_ENV === 'production';

const { generateCsrfToken, validateRequest } = doubleCsrf({
  getSecret: () => process.env.SESSION_SECRET,
  cookieName: 'nexus.csrf',
  cookieOptions: {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
  },
  getTokenFromRequest: (req) => req.headers['x-csrf-token'],
  size: 64,
  ignoredMethods: ['GET', 'HEAD', 'OPTIONS'],
});

export function csrfTokenRoute(req, res) {
  const token = generateCsrfToken(req, res);
  res.json({ token, headerName: 'X-CSRF-Token' });
}

export function csrfProtection(req, res, next) {
  try {
    const ok = validateRequest(req);
    if (!ok) {
      return res.status(403).json({ error: 'csrf_failed', message: 'Invalid or missing CSRF token.' });
    }
    next();
  } catch {
    return res.status(403).json({ error: 'csrf_failed', message: 'CSRF validation error.' });
  }
}