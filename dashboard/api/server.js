
import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { logger } from '../../bot/global_addons/error_logger.js';
import {
  connectDatabase,
  disconnectDatabase,
} from '../../data/schemas/connection.js';

import { buildSessionMiddleware } from './session.js';
import {
  attachSession,
  requireAuth,
} from './middleware/auth.js';

import {
  csrfTokenRoute,
  csrfProtection,
} from './middleware/csrf.js';

import { requireGuildAccess } from './middleware/guild_access.js';

import authRoutes from './auth_routes.js';
import guildRoutes from './guild_routes.js';
import economyRoutes from './economy_routes.js';
import moderationRoutes from './moderation_routes.js';
import levelsRoutes from './levels_routes.js';
import snapshotRoutes from './snapshot_routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const isProd = process.env.NODE_ENV === 'production';
const PORT = parseInt(process.env.PORT ?? '3000', 10);

const app = express();

app.set('trust proxy', 1);

// ── Security ───────────────────────────────────────────────

app.use(helmet({
  contentSecurityPolicy: isProd ? undefined : false,
  crossOriginEmbedderPolicy: false,
}));

// ── CORS ───────────────────────────────────────────────────

const allowedOrigins = [
  process.env.DASHBOARD_URL,
  process.env.API_URL,
]
  .filter(Boolean)
  .map((value) => value.trim().replace(/\/+$/, ''));

const renderOrigin = process.env.RENDER_EXTERNAL_URL
  ?.trim()
  .replace(/\/+$/, '');

app.use(cors({
  origin: (origin, cb) => {
    // Requests without Origin (curl, server-to-server).
    if (!origin) return cb(null, true);

    const requestOrigin = origin.trim().replace(/\/+$/, '');

    // Configured origins.
    if (allowedOrigins.includes(requestOrigin)) {
      return cb(null, true);
    }

    // Same-origin production requests.
    if (renderOrigin && requestOrigin === renderOrigin) {
      return cb(null, true);
    }

    logger.warn(
      { origin: requestOrigin },
      'CORS rejection'
    );

    return cb(new Error('CORS: origin not allowed'));
  },
  credentials: true,
}));

// ── Request parsing ────────────────────────────────────────

app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({
  extended: false,
  limit: '256kb',
}));

app.use(cookieParser());

app.use(buildSessionMiddleware());
app.use(attachSession);

// ── Rate limiting ──────────────────────────────────────────

app.use('/api', rateLimit({
  windowMs: 60_000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
}));

const authLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

// ── Health endpoints ───────────────────────────────────────

// /api/health
// Reports process health and database connection status.

app.get('/api/health', (_req, res) => {
  const states = [
    'disconnected',
    'connected',
    'connecting',
    'disconnecting',
  ];

  res.json({
    ok: true,
    uptime: Math.round(process.uptime()),
    db: states[mongoose.connection.readyState] ?? 'unknown',
    version: '0.1.0',
    env: isProd ? 'production' : 'development',
  });
});

// /api/ready
// Returns 503 until MongoDB is connected.

app.get('/api/ready', (_req, res) => {
  const ready = mongoose.connection.readyState === 1;

  const states = [
    'disconnected',
    'connected',
    'connecting',
    'disconnecting',
  ];

  res.status(ready ? 200 : 503).json({
    ready,
    db: states[mongoose.connection.readyState] ?? 'unknown',
  });
});

// ── CSRF ───────────────────────────────────────────────────

app.get('/api/csrf-token', csrfTokenRoute);

// ── Authentication routes ──────────────────────────────────

app.use(
  '/api/auth',
  authLimiter,
  (req, res, next) => {
    if (
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)
    ) {
      return csrfProtection(req, res, next);
    }

    next();
  },
  authRoutes
);

// Current authenticated user.

app.get('/api/me', requireAuth, (req, res) => {
  res.json({
    user: req.session.user,
    guilds: req.session.guilds,
  });
});

// ── Guild core routes ──────────────────────────────────────

app.use(
  '/api/guilds',
  requireAuth,
  (req, res, next) => {
    if (
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)
    ) {
      return csrfProtection(req, res, next);
    }

    next();
  },
  guildRoutes
);

// ── Guild write protection ─────────────────────────────────

const writeGuard = (req, res, next) => {
  if (
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)
  ) {
    return csrfProtection(req, res, next);
  }

  next();
};

// ── Guild feature routes ───────────────────────────────────

// Economy
app.use(
  '/api/guilds/:guildId',
  requireAuth,
  writeGuard,
  requireGuildAccess,
  economyRoutes
);

// Moderation
app.use(
  '/api/guilds/:guildId',
  requireAuth,
  writeGuard,
  requireGuildAccess,
  moderationRoutes
);

// Levels and engagement
app.use(
  '/api/guilds/:guildId',
  requireAuth,
  writeGuard,
  requireGuildAccess,
  levelsRoutes
);

// Snapshots and backups
app.use(
  '/api/guilds/:guildId',
  requireAuth,
  writeGuard,
  requireGuildAccess,
  snapshotRoutes
);

// ── API 404 ────────────────────────────────────────────────

app.use('/api', (_req, res) => {
  res.status(404).json({
    error: 'not_found',
    message: 'Endpoint not found.',
  });
});

// ── Dashboard static files ─────────────────────────────────

const dashboardDist = path.resolve(
  __dirname,
  '..',
  'interface',
  'dist'
);

if (isProd && fs.existsSync(dashboardDist)) {
  app.use(express.static(dashboardDist, {
    index: false,
    maxAge: '1h',
  }));

  // React Router fallback.
  app.get('*', (_req, res) => {
    res.sendFile(
      path.join(dashboardDist, 'index.html')
    );
  });
} else if (isProd) {
  logger.warn(
    `Dashboard build not found at ${dashboardDist} — /api/* works but the UI will 404.`
  );
}

// ── Global error handler ───────────────────────────────────

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  logger.error(
    {
      err,
      method: req.method,
      path: req.path,
    },
    'API unhandled error'
  );

  if (res.headersSent) return;

  res.status(500).json({
    error: 'internal_error',
    message: 'Internal server error.',
  });
});

// ── Startup ────────────────────────────────────────────────

async function start() {
  try {
    // Required environment validation.

    if (
      !process.env.SESSION_SECRET ||
      process.env.SESSION_SECRET.length < 32
    ) {
      throw new Error(
        'SESSION_SECRET must be set to at least 32 characters.'
      );
    }

    if (!process.env.DISCORD_CLIENT_ID) {
      throw new Error('DISCORD_CLIENT_ID is not set.');
    }

    if (!process.env.DISCORD_CLIENT_SECRET) {
      throw new Error('DISCORD_CLIENT_SECRET is not set.');
    }

    if (!process.env.DISCORD_REDIRECT_URI) {
      throw new Error('DISCORD_REDIRECT_URI is not set.');
    }

    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is not set.');
    }

    // Connect database.

    await connectDatabase();

    // Start API server.

    const server = app.listen(PORT, () => {
      logger.info(
        `Nexus API listening on port ${PORT} (${isProd ? 'production' : 'development'})`
      );
    });

    // ── Graceful shutdown ──────────────────────────────────

    const shutdown = (signal) => {
      logger.info(
        `Received ${signal}. Shutting down API...`
      );

      server.close(async () => {
        try {
          await disconnectDatabase();
        } catch (err) {
          logger.warn(
            { err },
            'DB disconnect during shutdown failed'
          );
        }

        logger.info('API shut down cleanly.');

        process.exit(0);
      });

      setTimeout(() => {
        process.exit(1);
      }, 10_000).unref();
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

  } catch (err) {
    logger.fatal(
      { err },
      'API failed to start'
    );

    process.exit(1);
  }
}

// ── Initialize ─────────────────────────────────────────────

start();
