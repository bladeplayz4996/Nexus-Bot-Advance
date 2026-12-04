/**
 * Nexus — discord_limits.js
 *
 * Single source of truth for Discord's actual message and embed limits.
 * Imported by both the server renderer AND the dashboard builder so that
 * server validation, client validation, and the live preview always agree.
 *
 * Dependency-free by design (no imports, no Node APIs).
 */

export const DISCORD_LIMITS = Object.freeze({
  message: Object.freeze({
    content: 2000,
    embeds: 10,
  }),
  embed: Object.freeze({
    title: 256,
    description: 4096,
    fields: 25,
    fieldName: 256,
    fieldValue: 1024,
    authorName: 256,
    footerText: 2048,
    totalCharacters: 6000,
  }),
  url: Object.freeze({
    maxLength: 2048,
  }),
  color: Object.freeze({
    min: 0,
    max: 0xffffff,
  }),
});

export default DISCORD_LIMITS;