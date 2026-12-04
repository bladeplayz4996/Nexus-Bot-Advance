/**
 * Nexus — command_manager.js
 *
 * Wrapper that every slash command routes through. Provides, in order:
 *   1. Guild requirement
 *   2. Feature enable check  (features.<featureKey>.enabled)
 *   3. Command enabled check (commandSettings.<name>.enabled)
 *   4. Permission check      (permission_guard.canUseCommand + explicit perms)
 *   5. Cooldown check        (cooldown_manager.applyCooldown)
 *   6. Optional deferReply
 *   7. Execute
 *   8. Audit
 *
 * Errors from `execute` bubble to interactionCreate.js, which logs and replies.
 * Pre-execution checks reply ephemerally here so users always get feedback.
 *
 * Public API:
 *   defineCommand({ data, execute, autocomplete?, category?, description?,
 *                   permissions?, requireGuild?, featureKey?, cooldownMs?, defer? })
 *   getCommandMeta(command)
 */

import { MessageFlags, PermissionsBitField } from 'discord.js';
import {
  getGuildConfig,
  isFeatureEnabled,
} from './config_manager.js';
import { canUseCommand } from './permission_guard.js';
import { applyCooldown, formatRemaining } from './cooldown_manager.js';
import { auditAction, logger } from './error_logger.js';

const DEFAULT_COOLDOWN_MS = 3_000;

function safeReply(interaction, payload) {
  const promise = interaction.replied || interaction.deferred
    ? interaction.followUp(payload)
    : interaction.reply(payload);
  return promise.catch(() => {});
}

export function defineCommand({
  data,
  execute,
  autocomplete = null,
  category = 'General',
  description = '',
  permissions = [],
  requireGuild = true,
  featureKey = null,
  cooldownMs = DEFAULT_COOLDOWN_MS,
  defer = null, // null | 'public' | 'ephemeral'
}) {
  if (!data || typeof data.toJSON !== 'function') {
    throw new Error('defineCommand: `data` must be a SlashCommandBuilder or equivalent.');
  }
  if (typeof execute !== 'function') {
    throw new Error('defineCommand: `execute` must be a function.');
  }

  const name = data.name;
  const meta = Object.freeze({
    name,
    category,
    description: description || data.description || '',
    permissions: [...permissions],
    featureKey,
    requireGuild,
    defaultCooldownMs: cooldownMs,
  });

  return {
    data,
    meta,
    autocomplete: autocomplete
      ? (interaction) => autocomplete(interaction, { meta })
      : undefined,
    async execute(interaction) {
      return runCommand(interaction, { meta, execute, permissions, requireGuild, featureKey, cooldownMs, defer });
    },
  };
}

async function runCommand(interaction, opts) {
  const { meta, execute, permissions, requireGuild, featureKey, cooldownMs, defer } = opts;
  const guildId = interaction.guildId;
  const userId = interaction.user?.id;
  const commandName = meta.name;

  // ── 1. Guild requirement ────────────────────────────────
  if (requireGuild && !interaction.guild) {
    return safeReply(interaction, {
      content: 'This command can only be used in a server.',
      flags: MessageFlags.Ephemeral,
    });
  }

  // ── 2. Feature enable check ─────────────────────────────
  if (featureKey && guildId) {
    const enabled = await isFeatureEnabled(guildId, featureKey).catch(() => true);
    if (!enabled) {
      return safeReply(interaction, {
        content: `The **${featureKey.replace(/_/g, ' ')}** feature is disabled on this server.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  }

  // ── 3–5. Load config → enabled/permission/cooldown ──────
  const member = interaction.member;
  const isOwnerOrAdmin = interaction.guild
    ? interaction.guild.ownerId === userId ||
      !!member?.permissions?.has(PermissionsBitField.Flags.Administrator)
    : false;

  let doc = null;
  if (guildId) {
    doc = await getGuildConfig(guildId).catch((err) => {
      logger.warn({ err, guildId, commandName }, 'Failed to load guild config during command dispatch');
      return null;
    });
  }

  const settings = doc?.commandSettings?.[commandName] ?? {};

  if (settings.enabled === false && !isOwnerOrAdmin) {
    return safeReply(interaction, {
      content: `The \`/${commandName}\` command is disabled on this server.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (guildId && interaction.guild && member && !isOwnerOrAdmin) {
    const result = canUseCommand({
      member,
      guild: interaction.guild,
      commandName,
      commandSettings: doc?.commandSettings ?? {},
      requiredPermissions: permissions,
      channelId: interaction.channelId,
    });
    if (!result.ok) {
      return safeReply(interaction, {
        content: result.reason ?? 'You cannot use this command.',
        flags: MessageFlags.Ephemeral,
      });
    }
  } else if (permissions.length && !isOwnerOrAdmin) {
    if (!member?.permissions?.has(permissions)) {
      return safeReply(interaction, {
        content: 'You are missing required permissions for this command.',
        flags: MessageFlags.Ephemeral,
      });
    }
  }

  const effectiveCooldown = Math.max(0, Number(settings.cooldown ?? cooldownMs ?? DEFAULT_COOLDOWN_MS));
  if (guildId && effectiveCooldown > 0) {
    const cdKey = `cmd:${commandName}:${guildId}:${userId}`;
    const { applied, remainingMs } = applyCooldown(cdKey, effectiveCooldown);
    if (!applied) {
      return safeReply(interaction, {
        content: `Slow down — try again in **${formatRemaining(remainingMs)}**.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  }

  // ── 6. Defer ────────────────────────────────────────────
  if (defer) {
    const flags = defer === 'ephemeral' ? MessageFlags.Ephemeral : undefined;
    try {
      await interaction.deferReply(flags !== undefined ? { flags } : {});
    } catch (err) {
      logger.warn({ err, commandName }, 'deferReply failed');
      return;
    }
  }

  // ── 7. Execute (errors bubble to interactionCreate) ────
  await execute(interaction);

  // ── 8. Audit (fire-and-forget) ─────────────────────────
  auditAction({
    guildId,
    userId,
    userTag: interaction.user?.tag ?? '',
    source: 'bot',
    action: `command.${commandName}`,
    metadata: { channelId: interaction.channelId },
  }).catch(() => {});
}

export function getCommandMeta(command) {
  if (command?.meta) return command.meta;
  return {
    name: command?.data?.name ?? 'unknown',
    category: 'General',
    description: command?.data?.description ?? '',
    permissions: [],
    featureKey: null,
    requireGuild: true,
    defaultCooldownMs: DEFAULT_COOLDOWN_MS,
  };
}