/**
 * Nexus — embed_renderer.js
 *
 * Pure JavaScript message/embed renderer + validator. This is the ONLY place
 * that builds Discord-ready message payloads across Nexus.
 *
 * Dependency-free so it can run on the server (bot) and in the browser
 * (dashboard live preview) with identical behaviour.
 *
 * Public API:
 *   normalizeMessagePayload(input)  -> normalized UI-shape payload
 *   validateMessagePayload(payload) -> { valid, errors, warnings }
 *   buildDiscordPayload(payload)    -> Discord-ready payload (color as int, URLs trimmed)
 *   renderMessage(input, ctx, scope, opts) -> { payload, validation }
 *   hexToInt(hex), intToHex(int)
 *   buildEmptyEmbed(), buildEmptyPayload()
 */

import { parseValue } from './variable_parser.js';
import { DISCORD_LIMITS } from './discord_limits.js';

const LIMITS = DISCORD_LIMITS;

// ────────────────────────────────────────────────────────────
// Small helpers
// ────────────────────────────────────────────────────────────

const HEX_RE = /^#?[0-9a-fA-F]{6}$/;

export function hexToInt(hex) {
  if (typeof hex !== 'string') return null;
  const trimmed = hex.trim().replace(/^#/, '');
  if (!HEX_RE.test(trimmed)) return null;
  return parseInt(trimmed, 16);
}

export function intToHex(int) {
  if (typeof int !== 'number' || Number.isNaN(int)) return null;
  if (int < 0 || int > LIMITS.color.max) return null;
  return `#${int.toString(16).padStart(6, '0').toUpperCase()}`;
}

function isHttpUrl(value) {
  if (typeof value !== 'string' || value.length === 0) return false;
  if (value.length > LIMITS.url.maxLength) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function trimString(v) {
  return typeof v === 'string' ? v : '';
}

function trimOrUndefined(v) {
  const t = trimString(v).trim();
  return t.length === 0 ? undefined : t;
}

// ────────────────────────────────────────────────────────────
// Empty shapes
// ────────────────────────────────────────────────────────────

export function buildEmptyEmbed() {
  return {
    author: { name: '', url: '', icon_url: '' },
    title: '',
    url: '',
    description: '',
    color: null,
    fields: [],
    thumbnail: { url: '' },
    image: { url: '' },
    footer: { text: '', icon_url: '' },
    timestamp: false,
  };
}

export function buildEmptyPayload() {
  return {
    content: '',
    embeds: [buildEmptyEmbed()],
  };
}

// ────────────────────────────────────────────────────────────
// Normalization (UI shape preserved; empties cleared)
// ────────────────────────────────────────────────────────────

/**
 * Returns a well-shaped payload with empty strings cleared to '' and nullables
 * to null. Never throws on bad input.
 */
export function normalizeMessagePayload(input) {
  const source = input && typeof input === 'object' ? input : {};
  const content = trimString(source.content);
  const embedsIn = Array.isArray(source.embeds) ? source.embeds : [];

  const embeds = embedsIn.slice(0, LIMITS.message.embeds).map((e) => {
    const embed = e && typeof e === 'object' ? e : {};
    const author = embed.author && typeof embed.author === 'object' ? embed.author : {};
    const thumbnail = embed.thumbnail && typeof embed.thumbnail === 'object' ? embed.thumbnail : {};
    const image = embed.image && typeof embed.image === 'object' ? embed.image : {};
    const footer = embed.footer && typeof embed.footer === 'object' ? embed.footer : {};
    const fieldsIn = Array.isArray(embed.fields) ? embed.fields : [];

    const fields = fieldsIn.slice(0, LIMITS.embed.fields).map((f) => {
      const field = f && typeof f === 'object' ? f : {};
      return {
        name: trimString(field.name),
        value: trimString(field.value),
        inline: !!field.inline,
      };
    });

    let color = null;
    if (typeof embed.color === 'string' && HEX_RE.test(embed.color)) {
      color = embed.color.startsWith('#') ? embed.color.toUpperCase() : `#${embed.color.toUpperCase()}`;
    } else if (typeof embed.color === 'number') {
      color = intToHex(embed.color);
    }

    return {
      author: {
        name: trimString(author.name),
        url: trimString(author.url),
        icon_url: trimString(author.icon_url),
      },
      title: trimString(embed.title),
      url: trimString(embed.url),
      description: trimString(embed.description),
      color,
      fields,
      thumbnail: { url: trimString(thumbnail.url) },
      image: { url: trimString(image.url) },
      footer: {
        text: trimString(footer.text),
        icon_url: trimString(footer.icon_url),
      },
      timestamp: !!embed.timestamp,
    };
  });

  return { content, embeds };
}

// ────────────────────────────────────────────────────────────
// Validation
// ────────────────────────────────────────────────────────────

/**
 * @returns {{ valid: boolean, errors: Array<{field:string,message:string}>, warnings: Array<{field:string,message:string}> }}
 */
export function validateMessagePayload(input) {
  const errors = [];
  const warnings = [];

  if (!input || typeof input !== 'object') {
    errors.push({ field: 'root', message: 'Payload must be an object.' });
    return { valid: false, errors, warnings };
  }

  const payload = normalizeMessagePayload(input);

  if (payload.content.length > LIMITS.message.content) {
    errors.push({
      field: 'content',
      message: `Message content exceeds ${LIMITS.message.content} characters (${payload.content.length}).`,
    });
  }

  if (payload.embeds.length > LIMITS.message.embeds) {
    errors.push({
      field: 'embeds',
      message: `Too many embeds (${payload.embeds.length}/${LIMITS.message.embeds}).`,
    });
  }

  let totalEmbedChars = 0;

  payload.embeds.forEach((embed, i) => {
    const p = `embeds[${i}]`;

    if (embed.title.length > LIMITS.embed.title) {
      errors.push({ field: `${p}.title`, message: `Title exceeds ${LIMITS.embed.title} chars.` });
    }
    if (embed.description.length > LIMITS.embed.description) {
      errors.push({ field: `${p}.description`, message: `Description exceeds ${LIMITS.embed.description} chars.` });
    }
    if (embed.author.name.length > LIMITS.embed.authorName) {
      errors.push({ field: `${p}.author.name`, message: `Author name exceeds ${LIMITS.embed.authorName} chars.` });
    }
    if (embed.footer.text.length > LIMITS.embed.footerText) {
      errors.push({ field: `${p}.footer.text`, message: `Footer text exceeds ${LIMITS.embed.footerText} chars.` });
    }
    if (embed.fields.length > LIMITS.embed.fields) {
      errors.push({ field: `${p}.fields`, message: `Too many fields (${embed.fields.length}/${LIMITS.embed.fields}).` });
    }

    embed.fields.forEach((field, j) => {
      const fp = `${p}.fields[${j}]`;
      if (field.name.length > LIMITS.embed.fieldName) {
        errors.push({ field: `${fp}.name`, message: `Field name exceeds ${LIMITS.embed.fieldName} chars.` });
      }
      if (field.value.length > LIMITS.embed.fieldValue) {
        errors.push({ field: `${fp}.value`, message: `Field value exceeds ${LIMITS.embed.fieldValue} chars.` });
      }
    });

    const urlChecks = [
      [embed.url, `${p}.url`, 'Title URL'],
      [embed.author.url, `${p}.author.url`, 'Author URL'],
      [embed.thumbnail.url, `${p}.thumbnail.url`, 'Thumbnail URL'],
      [embed.image.url, `${p}.image.url`, 'Image URL'],
      [embed.footer.icon_url, `${p}.footer.icon_url`, 'Footer icon URL'],
      [embed.author.icon_url, `${p}.author.icon_url`, 'Author icon URL'],
    ];
    for (const [value, field, label] of urlChecks) {
      if (value && !isHttpUrl(value)) {
        errors.push({ field, message: `${label} must be a valid http(s) URL.` });
      }
    }

    if (embed.color !== null && !HEX_RE.test(embed.color)) {
      errors.push({ field: `${p}.color`, message: 'Color must be a valid hex like #5865F2.' });
    }

    totalEmbedChars +=
      embed.title.length +
      embed.description.length +
      embed.author.name.length +
      embed.footer.text.length;
    for (const f of embed.fields) {
      totalEmbedChars += f.name.length + f.value.length;
    }

    const isEmpty =
      !embed.title &&
      !embed.description &&
      !embed.author.name &&
      embed.fields.length === 0 &&
      !embed.image.url &&
      !embed.thumbnail.url &&
      !embed.footer.text;

    if (isEmpty) {
      warnings.push({ field: p, message: 'Embed is empty and will not be displayed.' });
    }
  });

  if (totalEmbedChars > LIMITS.embed.totalCharacters) {
    errors.push({
      field: 'embeds',
      message: `Total embed characters exceed ${LIMITS.embed.totalCharacters} (${totalEmbedChars}).`,
    });
  }

  return { valid: errors.length === 0, errors, warnings };
}

// ────────────────────────────────────────────────────────────
// Discord-ready payload builder
// ────────────────────────────────────────────────────────────

/**
 * Converts the UI-shape payload into a Discord-ready payload. Empty strings
 * are dropped, hex colors become integers, empty embeds are omitted.
 *
 * `channel.send(result)` accepts this directly.
 */
export function buildDiscordPayload(input) {
  const payload = normalizeMessagePayload(input);
  const out = {};

  if (payload.content) out.content = payload.content;

  const embeds = [];
  for (const embed of payload.embeds) {
    const isEmbedEmpty =
      !embed.title &&
      !embed.description &&
      !embed.author.name &&
      embed.fields.length === 0 &&
      !embed.image.url &&
      !embed.thumbnail.url &&
      !embed.footer.text;
    if (isEmbedEmpty) continue;

    const d = {};
    if (embed.title) d.title = embed.title;
    if (embed.url) d.url = embed.url;
    if (embed.description) d.description = embed.description;
    const colorInt = hexToInt(embed.color);
    if (colorInt !== null) d.color = colorInt;

    if (embed.author.name) {
      d.author = { name: embed.author.name };
      if (embed.author.url) d.author.url = embed.author.url;
      if (embed.author.icon_url) d.author.icon_url = embed.author.icon_url;
    }

    if (embed.fields.length > 0) {
      d.fields = embed.fields
        .filter((f) => f.name && f.value)
        .map((f) => ({ name: f.name, value: f.value, inline: f.inline }));
    }

    if (embed.thumbnail.url) d.thumbnail = { url: embed.thumbnail.url };
    if (embed.image.url) d.image = { url: embed.image.url };

    if (embed.footer.text) {
      d.footer = { text: embed.footer.text };
      if (embed.footer.icon_url) d.footer.icon_url = embed.footer.icon_url;
    }

    if (embed.timestamp) d.timestamp = new Date().toISOString();

    embeds.push(d);
  }

  if (embeds.length > 0) out.embeds = embeds;
  return out;
}

// ────────────────────────────────────────────────────────────
// Combined: parse variables + validate + build
// ────────────────────────────────────────────────────────────

/**
 * Full pipeline: parse variables → validate → return both the raw
 * (variable-resolved) UI payload and the Discord-ready payload.
 *
 * @param {object} input - UI-shape message payload
 * @param {object} ctx - variable resolution context
 * @param {string|string[]|undefined} scope - variable scope (see variable_parser.js)
 * @param {{ skipValidation?: boolean }} options
 * @returns {{ payload: object, discord: object|null, validation: object, resolved: object }}
 */
export function renderMessage(input, ctx = {}, scope, options = {}) {
  const resolved = parseValue(normalizeMessagePayload(input), ctx, scope);
  const validation = validateMessagePayload(resolved);
  const discord = validation.valid ? buildDiscordPayload(resolved) : null;
  return { payload: resolved, discord, validation, resolved };
}