/**
 * Nexus — error_logger.js
 *
 * Centralized structured logger + unified error reporting + audit dispatch.
 *
 * - `logger`      → pino instance (structured, redacting, dev-pretty / prod-JSON)
 * - `logError`    → consistent error logging with structured context
 * - `auditAction` → writes an entry to the AuditLog collection
 */

import pino from 'pino';
import { AuditLog } from '../../data/schemas/models/AuditLog.js';

const isProduction = process.env.NODE_ENV === 'production';

const transport = isProduction
  ? undefined
  : pino.transport({
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:HH:MM:ss.l',
        ignore: 'pid,hostname,service',
        singleLine: false,
        messageFormat: '{msg}',
      },
    });

export const logger = pino(
  {
    level: process.env.LOG_LEVEL || (isProduction ? 'info' : 'debug'),
    base: { service: 'nexus' },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
      level: (label) => ({ level: label }),
    },
    redact: {
      paths: [
        'DISCORD_TOKEN',
        'DISCORD_CLIENT_SECRET',
        'SESSION_SECRET',
        'MONGODB_URI',
        'access_token',
        'refresh_token',
        'authorization',
        'req.headers.authorization',
        'req.headers.cookie',
        'password',
        'secret',
      ],
      censor: '[REDACTED]',
    },
  },
  transport,
);

export default logger;

// ────────────────────────────────────────────────────────────
// Unified error reporting
// ────────────────────────────────────────────────────────────

/**
 * Structured error logging.
 * @param {Error|any} error
 * @param {object} context - { message?, guildId?, userId?, action?, ...extras }
 */
export function logError(error, context = {}) {
  const { message = 'Error', ...rest } = context;
  logger.error({ err: error, ...rest }, message);
}

// ────────────────────────────────────────────────────────────
// Audit dispatch
// ────────────────────────────────────────────────────────────

/**
 * Write an audit log entry. Fails soft: audit failures never break the
 * caller. `action` is required (e.g. 'config.update', 'moderation.ban').
 *
 * @param {object} entry
 * @param {string|null} entry.guildId
 * @param {string|null} entry.userId
 * @param {string} [entry.userTag]
 * @param {'bot'|'dashboard'|'system'} [entry.source]
 * @param {string} entry.action
 * @param {string|null} [entry.target]
 * @param {object} [entry.metadata]
 * @param {string|null} [entry.ip]
 * @returns {Promise<object|null>} the created AuditLog doc, or null on failure
 */
export async function auditAction({
  guildId = null,
  userId = null,
  userTag = '',
  source = 'bot',
  action,
  target = null,
  metadata = {},
  ip = null,
}) {
  if (!action) {
    logger.warn('auditAction called without an action — entry skipped');
    return null;
  }
  try {
    return await AuditLog.create({
      guildId,
      userId,
      userTag,
      source,
      action,
      target,
      metadata,
      ip,
    });
  } catch (error) {
    logger.error({ err: error, action, guildId }, 'Failed to write audit log entry');
    return null;
  }
}