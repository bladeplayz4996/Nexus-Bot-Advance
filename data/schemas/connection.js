/**
 * Nexus — connection.js
 *
 * Single source of truth for MongoDB connection state. Shared by the bot,
 * the API, and maintenance scripts (sync.js, seed.js).
 */

import mongoose from 'mongoose';
import { logger } from '../../bot/global_addons/error_logger.js';

let pendingConnection = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (pendingConnection) return pendingConnection;

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set. Add it to .env before connecting.');

  pendingConnection = mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    socketTimeoutMS: 45_000,
    maxPoolSize: 20,
    minPoolSize: 2,
    autoIndex: process.env.NODE_ENV !== 'production',
  });

  try {
    await pendingConnection;
    logger.info(`MongoDB connected to database "${mongoose.connection.name}"`);
    return mongoose.connection;
  } finally {
    pendingConnection = null;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState === 0) return;
  await mongoose.disconnect();
  logger.info('MongoDB disconnected');
}

mongoose.connection.on('error', (err) => logger.error({ err }, 'MongoDB connection error'));
mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));
mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));