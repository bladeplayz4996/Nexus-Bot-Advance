/**
 * Nexus — command_loader.js
 *
 * Two roles:
 *   1. loadCommands(client)   — read bot/commands/*.js and populate client.commands
 *   2. registerCommands(client) — push commands to Discord (dev guild or global)
 *
 * Supported command file shapes:
 *
 *   A) Single command (default export):
 *        export default { data, execute, ... }
 *
 *   B) Multiple commands (default export array):
 *        export default [cmd1, cmd2]
 *
 *   C) Multiple commands (named export):
 *        export const commands = [cmd1, cmd2]
 *
 * A file may combine B and C; all commands are collected.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { logger } from '../global_addons/error_logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function collectCommandsFromModule(module) {
  const collected = [];

  if (Array.isArray(module.commands)) collected.push(...module.commands);
  else if (module.commands && typeof module.commands === 'object') collected.push(module.commands);

  if (Array.isArray(module.default)) collected.push(...module.default);
  else if (module.default && typeof module.default === 'object' && module.default.data) {
    collected.push(module.default);
  }

  return collected;
}

export async function loadCommands(client) {
  const commandsDir = path.resolve(__dirname, '..', 'commands');

  if (!fs.existsSync(commandsDir)) {
    logger.warn(`Commands directory not found: ${commandsDir}`);
    return;
  }

  const files = fs.readdirSync(commandsDir).filter((f) => f.endsWith('.js'));
  let loaded = 0;
  let failed = 0;

  for (const file of files) {
    const filePath = path.join(commandsDir, file);

    try {
      const module = await import(pathToFileURL(filePath).href);
      const candidates = collectCommandsFromModule(module);

      if (candidates.length === 0) {
        logger.warn(`Command file "${file}" exported no recognizable command objects. Skipping.`);
        failed++;
        continue;
      }

      for (const command of candidates) {
        const name = command?.data?.name;
        if (!name) {
          logger.warn(`Command in "${file}" is missing data.name. Skipping entry.`);
          failed++;
          continue;
        }
        if (typeof command.execute !== 'function') {
          logger.warn(`Command "${name}" in "${file}" has no execute() function. Skipping.`);
          failed++;
          continue;
        }
        if (client.commands.has(name)) {
          logger.warn(`Duplicate command name "${name}" in "${file}". Overwriting previous entry.`);
        }
        client.commands.set(name, command);
        loaded++;
        logger.debug(`Loaded command "${name}" from ${file}`);
      }
    } catch (error) {
      logger.error({ err: error, file }, `Failed to load command file "${file}"`);
      failed++;
    }
  }

  logger.info(`Loaded ${loaded} slash command(s)${failed ? ` (${failed} failed)` : ''}`);
}

export async function registerCommands(client) {
  if (!client.application) {
    logger.warn('Cannot register commands: client.application is not available yet.');
    return false;
  }

  const payloads = [...client.commands.values()].map((c) => c.data.toJSON());
  const devGuildId = process.env.DEV_GUILD_ID?.trim();

  try {
    if (devGuildId) {
      const guild = await client.guilds.fetch(devGuildId).catch(() => null);
      if (!guild) {
        logger.warn(
          `DEV_GUILD_ID="${devGuildId}" not found or Nexus is not a member of that guild. Skipping command registration.`,
        );
        return false;
      }

      await client.application.commands.set(payloads, guild.id);
      logger.info(`Registered ${payloads.length} command(s) to dev guild "${guild.name}" (${guild.id})`);

      // Clear stale global commands so users don't see duplicates.
      const globalCommands = await client.application.commands.fetch();
      if (globalCommands.size > 0) {
        await client.application.commands.set([]);
        logger.info(`Cleared ${globalCommands.size} stale global command(s).`);
      }
    } else {
      await client.application.commands.set(payloads);
      logger.info(`Registered ${payloads.length} global command(s).`);
    }

    return true;
  } catch (error) {
    logger.error({ err: error }, 'Failed to register slash commands.');
    return false;
  }
}