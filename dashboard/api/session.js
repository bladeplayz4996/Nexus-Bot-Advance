/**
 * Nexus — session.js
 *
 * Session middleware factory. Sessions are stored in MongoDB via connect-mongo
 * (independent MongoClient instance — isolated from the bot's Mongoose pool).
 *
 * Cookie attributes:
 *   httpOnly   — no JS access (XSS mitigation)
 *   secure     — HTTPS-only in production
 *   sameSite   — 'lax' (blocks third-party form POSTs, allows top-level nav)
 *   path       — '/'
 *   maxAge     — 7 days, refreshed on activity (rolling)
 */

import session from 'express-session';
import MongoStore from 'connect-mongo';
import { logger } from '../../bot/global_addons/error_logger.js';

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);

export function buildSessionMiddleware() {
  const isProd = process.env.NODE_ENV === 'production';

  const store = MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    collectionName: 'sessions',
    ttl: TTL_SECONDS,
    autoRemove: 'native',
    // Throttle DB touches to once per 24h — active users still refresh their cookie every request.
    touchAfter: 24 * 3600,
  });
  store.on('error', (err) => logger.error({ err }, 'Session store error'));

  return session({
    name: 'nexus.sid',
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    store,
    cookie: {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TTL_MS,
    },
  });
}