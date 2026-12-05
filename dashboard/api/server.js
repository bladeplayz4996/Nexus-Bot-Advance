
/**
 * Nexus — Dashboard API Server
 *
 * FadeHost combined deployment:
 * - Express Dashboard API
 * - React/Vite static dashboard
 * - Discord OAuth
 * - MongoDB
 *
 * Dashboard and API share the same domain.
 */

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

// FadeHost supplies PORT automatically.
// 5173 is the configured fallback in your FadeHost screenshot.
const PORT = Number.parseInt(process.env.PORT || '5173', 10);

const app = express();

app.set('trust proxy', 1);

// ── Security ───────────────────────────────────────────────

app.use(
  helmet({
    contentSecurityPolicy: isProd ? undefined : false,
    crossOriginEmbedderPolicy: false,
  })
);

// ── CORS ───────────────────────────────────────────────────

const allowedOrigins = [
  process.env.DASHBOARD_URL,
  process.env.API_URL,
]
  .filter(Boolean)
  .map((value) => value.trim().replace(/\/+$/, ''));

app.use(
  cors({
    origin: (origin, cb) => {
      // Requests without Origin (curl, server-to-server).
      if (!origin) {
        return cb(null, true);
      }

      const requestOrigin = origin.trim().replace(/\/+$/, '');

      if (allowedOrigins.includes(requestOrigin)) {
        return cb(null, true);
      }

      logger.warn(
        { origin: requestOrigin },
        'CORS rejection'
      );

      return cb(new Error('CORS: origin not allowed'));
    },
    credentials: true,
  })
);

// ── Request parsing ────────────────────────────────────────

app.use(express.json({ limit: '256kb' }));

app.use(
  express.urlencoded({
    extended: false,
    limit: '256kb',
  })
);

app.use(cookieParser());

app.use(buildSessionMiddleware());
app.use(attachSession);

// ── Rate limiting ──────────────────────────────────────────

app.use(
  '/api',
  rateLimit({
    windowMs: 60_000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

const authLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

// ── Health endpoints ───────────────────────────────────────

const databaseStates = [
  'disconnected',
  'connected',
  'connecting',
  'disconnecting',
];

// FadeHost health check:
// GET /api/health

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    uptime: Math.round(process.uptime()),
    db:
      databaseStates[mongoose.connection.readyState] ??
      'unknown',
    version: '0.1.0',
    env: isProd ? 'production' : 'development',
  });
});

// Database readiness:
// GET /api/ready

app.get('/api/ready', (_req, res) => {
  const ready = mongoose.connection.readyState === 1;

  res.status(ready ? 200 : 503).json({
    ready,
    db:
      databaseStates[mongoose.connection.readyState] ??
      'unknown',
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

const dashboardIndex = path.join(
  dashboardDist,
  'index.html'
);

// Serve dashboard whenever a valid build exists.
// This avoids depending only on NODE_ENV for static serving.

if (
  fs.existsSync(dashboardDist) &&
  fs.existsSync(dashboardIndex)
) {
  logger.info(
    { dashboardDist },
    'Dashboard build found'
  );

  app.use(
    express.static(dashboardDist, {
      index: false,
      maxAge: isProd ? '1h' : 0,
    })
  );

  // React Router fallback.
  // API requests are handled above.

  app.get('*', (_req, res) => {
    res.sendFile(dashboardIndex);
  });
} else {
  logger.error(
    { dashboardDist },
    'Dashboard build missing. Run npm run build.'
  );

  app.get('/', (_req, res) => {
    res.status(503).send(
      'Nexus dashboard build is missing. Please check the deployment build.'
    );
  });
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

    if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
      throw new Error(`Invalid server port: ${PORT}`);
    }

    // Connect database.

    await connectDatabase();

    // Start API server on FadeHost's assigned port.

    const server = app.listen(PORT, '0.0.0.0', () => {
      logger.info(
        `Nexus API listening on 0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`
      );
    });

    // ── Graceful shutdown ──────────────────────────────────

    let shuttingDown = false;

    const shutdown = (signal) => {
      if (shuttingDown) return;

      shuttingDown = true;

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
        logger.error('API shutdown timed out.');
        process.exit(1);
      }, 10_000).unref();
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    server.on('error', (err) => {
      logger.fatal(
        { err },
        'API server error'
      );

      shutdown('SERVER_ERROR');
    });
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
