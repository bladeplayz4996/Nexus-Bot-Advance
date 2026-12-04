/**
 * Nexus — tag_feature.js
 *
 * Reusable text/embed snippets triggered by `?tagname` (prefix configurable
 * via features.tags.config.trigger, default '?'). CRUD functions here are
 * called by slash commands added in STEP 07.
 */

import { Tag } from '../../data/schemas/models/Tag.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { renderMessage, buildDiscordPayload } from '../global_addons/embed_renderer.js';
import { logger } from '../global_addons/error_logger.js';

const DEFAULT_PREFIX = '?';

// ────────────────────────────────────────────────────────────
// CRUD (used by slash commands in STEP 07 + dashboard in STEP 16)
// ────────────────────────────────────────────────────────────

export async function createTag({ guildId, name, payload, description, createdBy, allowedRoles, deniedRoles }) {
  const normalized = String(name).trim().toLowerCase();
  if (!/^[a-z0-9_-]{1,32}$/.test(normalized)) {
    throw new Error('Tag name must be 1–32 chars: a-z, 0-9, _, -');
  }
  return Tag.findOneAndUpdate(
    { guildId, name: normalized },
    { $set: { payload, description: description ?? '', createdBy, allowedRoles: allowedRoles ?? [], deniedRoles: deniedRoles ?? [] } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

export async function getTag(guildId, name) {
  return Tag.findOne({ guildId, name: String(name).toLowerCase() });
}

export async function listTags(guildId) {
  return Tag.find({ guildId }).sort({ name: 1 }).lean();
}

export async function deleteTag(guildId, name) {
  return Tag.deleteOne({ guildId, name: String(name).toLowerCase() });
}

// ────────────────────────────────────────────────────────────
// Dispatch on message
// ────────────────────────────────────────────────────────────

function buildCtx(message, tagName) {
  return {
    user: message.author,
    member: message.member,
    guild: message.guild,
    channel: message.channel,
    tagName,
    botName: message.client.user?.username,
  };
}

export async function handleMessage(message) {
  if (!message.guild || message.author.bot) return;
  const content = message.content ?? '';
  if (!content || content.length > 100) return;

  const doc = await getGuildConfig(message.guild.id).catch(() => null);
  if (!doc) return;

  const feature = doc.features?.tags;
  if (!feature?.enabled) return;

  const prefix = feature.config?.trigger ?? DEFAULT_PREFIX;
  if (!content.startsWith(prefix)) return;

  const tagName = content.slice(prefix.length).split(/\s+/)[0];
  if (!tagName) return;

  const tag = await getTag(message.guild.id, tagName).catch(() => null);
  if (!tag) return;

  // Permission gates
  if (tag.allowedRoles.length) {
    const member = message.member;
    if (!member || !tag.allowedRoles.some((id) => member.roles.cache.has(id))) return;
  }
  if (tag.deniedRoles.length) {
    const member = message.member;
    if (member && tag.deniedRoles.some((id) => member.roles.cache.has(id))) return;
  }

  const { payload, validation } = renderMessage(tag.payload, buildCtx(message, tag.name), 'tag');
  if (!validation.valid) {
    logger.warn({ guildId: message.guild.id, tagName }, 'Tag payload invalid');
    return;
  }

  try {
    const body = buildDiscordPayload(payload);
    if (body.content || body.embeds?.length) await message.reply(body);
    Tag.updateOne({ _id: tag._id }, { $inc: { uses: 1 } }).catch(() => {});
  } catch (error) {
    logger.warn({ err: error, guildId: message.guild.id }, 'Tag send failed');
  }
}