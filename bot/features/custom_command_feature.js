/**
 * Nexus — custom_command_feature.js
 *
 * Prefix-triggered custom commands (`!name` by default). Supports variables
 * ({user.mention}, {args}, {command.name}, {server.name}, …), cooldowns,
 * role/channel restrictions, and enable/disable.
 *
 * If the guild sets message prefix equal to the tag prefix and a tag with the
 * same trigger exists, tags take priority — custom commands yield to avoid
 * double replies.
 *
 * Public API:
 *   createOrUpdateCommand, getCommand, listCommands, deleteCommand, toggleCommand
 *   handleMessage(message)  — event dispatcher
 */

import { CustomCommand } from '../../data/schemas/models/CustomCommand.js';
import { Tag } from '../../data/schemas/models/Tag.js';
import { getGuildConfig } from '../global_addons/config_manager.js';
import { renderMessage, buildDiscordPayload } from '../global_addons/embed_renderer.js';
import { applyCooldown } from '../global_addons/cooldown_manager.js';
import { logger, logError } from '../global_addons/error_logger.js';

const NAME_RE = /^[a-z0-9_-]{1,32}$/;
const MAX_COMMANDS_PER_GUILD = 100;
const MAX_ARGS_LENGTH = 1000;

// ────────────────────────────────────────────────────────────
// CRUD
// ────────────────────────────────────────────────────────────

export async function createOrUpdateCommand({
  guildId,
  name,
  payload,
  description,
  createdBy,
  aliases = [],
  cooldownMs = 3_000,
  allowedRoles = [],
  deniedRoles = [],
  allowedChannels = [],
  deniedChannels = [],
}) {
  if (!guildId) throw new Error('guildId is required');
  const normalized = String(name).trim().toLowerCase();
  if (!NAME_RE.test(normalized)) {
    throw new Error('Command name must be 1–32 chars containing only a-z, 0-9, _ or -.');
  }
  if (!payload || typeof payload !== 'object') {
    throw new Error('A response payload is required.');
  }

  const count = await CustomCommand.countDocuments({ guildId, name: { $ne: normalized } });
  if (count >= MAX_COMMANDS_PER_GUILD) {
    throw new Error(`This server already has ${MAX_COMMANDS_PER_GUILD} custom commands.`);
  }

  return CustomCommand.findOneAndUpdate(
    { guildId, name: normalized },
    {
      $set: {
        payload,
        description: description ?? '',
        createdBy,
        aliases: aliases.map((a) => String(a).toLowerCase()).filter((a) => NAME_RE.test(a)),
        cooldownMs: Math.max(0, Number(cooldownMs) || 0),
        allowedRoles,
        deniedRoles,
        allowedChannels,
        deniedChannels,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

export async function getCommand(guildId, name) {
  return CustomCommand.findOne({ guildId, name: String(name).toLowerCase() });
}

export async function listCommands(guildId) {
  return CustomCommand.find({ guildId }).sort({ name: 1 }).lean();
}

export async function deleteCommand(guildId, name) {
  return CustomCommand.deleteOne({ guildId, name: String(name).toLowerCase() });
}

export async function toggleCommand(guildId, name) {
  const cmd = await getCommand(guildId, name);
  if (!cmd) return null;
  cmd.enabled = !cmd.enabled;
  await cmd.save();
  return cmd;
}

// ────────────────────────────────────────────────────────────
// Dispatch
// ────────────────────────────────────────────────────────────

export async function handleMessage(message) {
  if (!message.guild || message.author.bot || message.system) return;
  const content = message.content ?? '';
  if (!content || content.length > 2000) return;

  const doc = await getGuildConfig(message.guild.id).catch(() => null);
  if (!doc) return;

  const feature = doc.features?.custom_commands;
  if (feature?.enabled === false) return;

  const prefix =
    feature?.config?.prefix ??
    doc.prefix ??
    '!';
  if (!prefix || !content.startsWith(prefix)) return;

  const withoutPrefix = content.slice(prefix.length).trim();
  if (!withoutPrefix) return;

  const tokens = withoutPrefix.split(/\s+/);
  const name = tokens[0].toLowerCase();
  const args = tokens.slice(1).join(' ').slice(0, MAX_ARGS_LENGTH);

  const cmd = await getCommand(message.guild.id, name).catch(() => null);
  if (!cmd || !cmd.enabled) return;

  // ── Tag conflict: yield to tags if the same trigger exists ─
  const tagsFeature = doc.features?.tags;
  const tagPrefix = tagsFeature?.config?.trigger ?? '?';
  if (tagsFeature?.enabled !== false && tagPrefix === prefix) {
    const conflictTag = await Tag.findOne({ guildId: message.guild.id, name }).lean().catch(() => null);
    if (conflictTag) return;
  }

  // ── Permission gates ──────────────────────────────────────
  const member = message.member;
  if (cmd.allowedRoles?.length && !cmd.allowedRoles.some((id) => member?.roles?.cache?.has(id))) return;
  if (cmd.deniedRoles?.length && cmd.deniedRoles.some((id) => member?.roles?.cache?.has(id))) return;
  if (cmd.allowedChannels?.length && !cmd.allowedChannels.includes(message.channel.id)) return;
  if (cmd.deniedChannels?.length && cmd.deniedChannels.includes(message.channel.id)) return;

  // ── Cooldown ──────────────────────────────────────────────
  const cdKey = `ccmd:${message.guild.id}:${message.author.id}:${name}`;
  const { applied } = applyCooldown(cdKey, cmd.cooldownMs ?? 3_000);
  if (!applied) return;

  // ── Render + send ─────────────────────────────────────────
  const ctx = {
    user: message.author,
    member,
    guild: message.guild,
    channel: message.channel,
    commandName: name,
    args,
    prefix,
    messageContent: message.content,
    botName: message.client.user?.username,
  };

  const { payload, validation } = renderMessage(cmd.payload, ctx, 'custom_command');
  if (!validation.valid) {
    logger.warn(
      { guildId: message.guild.id, commandName: name, errors: validation.errors },
      'Custom command payload invalid — skipping send',
    );
    return;
  }

  try {
    const body = buildDiscordPayload(payload);
    if (body.content || body.embeds?.length) {
      await message.reply(body);
      CustomCommand.updateOne({ _id: cmd._id }, { $inc: { uses: 1 } }).catch(() => {});
    }
  } catch (error) {
    logError(error, {
      action: 'custom_command.dispatch',
      guildId: message.guild.id,
      commandName: name,
      userId: message.author.id,
    });
  }
}