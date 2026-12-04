/**
 * Nexus — event_loader.js
 *
 * Reads every `.js` file in bot/events/ and binds it to the client.
 * Each event module must export:
 *   { name, once?, execute }
 * as either a default export or a named export `event`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { logger } from '../global_addons/error_logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function loadEvents(client) {
  const eventsDir = path.resolve(__dirname, '..', 'events');

  if (!fs.existsSync(eventsDir)) {
    logger.warn(`Events directory not found: ${eventsDir}`);
    return;
  }

  const files = fs.readdirSync(eventsDir).filter((f) => f.endsWith('.js'));
  let loaded = 0;
  let failed = 0;

  for (const file of files) {
    const filePath = path.join(eventsDir, file);

    try {
      const module = await import(pathToFileURL(filePath).href);
      const event = module.default ?? module.event;

      if (!event || typeof event !== 'object') {
        logger.warn(`Event file "${file}" does not export a default object. Skipping.`);
        failed++;
        continue;
      }

      if (typeof event.name !== 'string' || typeof event.execute !== 'function') {
        logger.warn(`Event file "${file}" is missing a valid 'name' or 'execute'. Skipping.`);
        failed++;
        continue;
      }

      const wrapped = (...args) => event.execute(...args);

      if (event.once) {
        client.once(event.name, wrapped);
      } else {
        client.on(event.name, wrapped);
      }

      loaded++;
      logger.debug(`Loaded event "${event.name}" from ${file}${event.once ? ' [once]' : ''}`);
    } catch (error) {
      logger.error({ err: error, file }, `Failed to load event file "${file}"`);
      failed++;
    }
  }

  logger.info(`Loaded ${loaded} event handler(s)${failed ? ` (${failed} failed)` : ''}`);
}