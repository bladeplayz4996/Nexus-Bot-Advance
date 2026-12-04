import 'dotenv/config';
import { Client, Collection, GatewayIntentBits, Partials } from 'discord.js';
import { logger } from './global_addons/error_logger.js';
import { loadEvents } from './loaders/event_loader.js';
import { loadCommands, registerCommands } from './loaders/command_loader.js';
import { connectDatabase, disconnectDatabase } from '../data/schemas/connection.js';
import { startScheduler, stopScheduler } from './features/feature_scheduler.js';

const INTENTS = [
  GatewayIntentBits.Guilds,
  GatewayIntentBits.GuildMembers,
  GatewayIntentBits.GuildModeration,
  GatewayIntentBits.GuildEmojisAndStickers,
  GatewayIntentBits.GuildIntegrations,
  GatewayIntentBits.GuildWebhooks,
  GatewayIntentBits.GuildInvites,
  GatewayIntentBits.GuildVoiceStates,
  GatewayIntentBits.GuildPresences,
  GatewayIntentBits.GuildMessages,
  GatewayIntentBits.GuildMessageReactions,
  GatewayIntentBits.GuildMessageTyping,
  GatewayIntentBits.GuildScheduledEvents,
  GatewayIntentBits.AutoModerationConfiguration,
  GatewayIntentBits.AutoModerationExecution,
  GatewayIntentBits.DirectMessages,
  GatewayIntentBits.DirectMessageReactions,
  GatewayIntentBits.DirectMessageTyping,
  GatewayIntentBits.MessageContent,
];

const PARTIALS = [
  Partials.Channel,
  Partials.Message,
  Partials.Reaction,
  Partials.User,
  Partials.GuildMember,
  Partials.GuildScheduledEvent,
  Partials.ThreadMember,
];

class NexusClient extends Client {
  constructor(options) {
    super(options);
    this.commands = new Collection();
    this.cooldowns = new Collection();
    this.startTime = Date.now();
    this.isShuttingDown = false;
  }
  get uptimeMs() { return Date.now() - this.startTime; }
}

const client = new NexusClient({ intents: INTENTS, partials: PARTIALS });

async function start() {
  try {
    logger.info('Nexus starting up...');

    if (!process.env.DISCORD_TOKEN) throw new Error('DISCORD_TOKEN is missing.');
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing.');

    await connectDatabase();
    await loadCommands(client);
    await loadEvents(client);

    logger.info('Connecting to the Discord gateway...');
    await client.login(process.env.DISCORD_TOKEN);
    await registerCommands(client);

    startScheduler(client);
    logger.info(`Nexus is fully initialized in ${Date.now() - client.startTime}ms`);
  } catch (error) {
    logger.fatal({ err: error }, 'Failed to start Nexus');
    process.exit(1);
  }
}

async function shutdown(signal) {
  if (client.isShuttingDown) return;
  client.isShuttingDown = true;
  logger.info(`Received ${signal}. Shutting down gracefully...`);

  const watchdog = setTimeout(() => {
    logger.error('Graceful shutdown timed out after 15s. Forcing exit.');
    process.exit(1);
  }, 15_000);
  watchdog.unref?.();

  try {
    stopScheduler();
    await client.destroy();
    await disconnectDatabase().catch((err) => logger.warn({ err }, 'DB disconnect error'));
    clearTimeout(watchdog);
    logger.info('Nexus shut down cleanly.');
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, 'Error during shutdown');
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => logger.error({ err: reason }, 'Unhandled promise rejection'));
process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'Uncaught exception');
  setTimeout(() => process.exit(1), 1_000);
});

start();