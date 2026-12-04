/**
 * Nexus — variable_parser.js
 *
 * Centralized variable registry + resolver. This module is dependency-free
 * (no imports) so it can be consumed by the bot, the API, AND the dashboard
 * preview renderer without bundling Node-only code.
 *
 * Usage:
 *   parseString('Welcome {user.mention}!', ctx, 'welcome')
 *   parseValue(payloadObject, ctx, 'giveaway')   // recursive, safe for embeds
 *   parse(input, ctx, scope)                      // alias of parseValue
 *
 * Scope behaviour:
 *   - scope === undefined  → all variables resolve (dashboard admin preview)
 *   - scope === 'name'     → only variables whose scopes include 'name'
 *                            or UNIVERSAL resolve; others → fallback ''
 *   - scope === ['a','b']  → resolve if allowed by any of the scopes
 *
 * Fallback behaviour:
 *   - Resolver returns null / undefined / throws → replaced with `fallback` ('')
 *   - Never leaks raw `{token}` text to end users
 */

const UNIVERSAL = '*';

// ────────────────────────────────────────────────────────────
// Small formatters (kept inside this module for portability)
// ────────────────────────────────────────────────────────────

function formatDuration(ms) {
  if (ms == null) return null;
  if (typeof ms !== 'number') return String(ms);
  if (ms <= 0) return '0s';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  if (seconds && !days && !hours) parts.push(`${seconds}s`);
  return parts.join(' ') || '0s';
}

function mentionOf(entity) {
  if (!entity) return null;
  if (typeof entity === 'string') return entity;
  if (typeof entity.toString === 'function') {
    const s = entity.toString();
    if (s && s !== '[object Object]') return s;
  }
  return entity.id ? `<@${entity.id}>` : null;
}

// ────────────────────────────────────────────────────────────
// Registry
// ────────────────────────────────────────────────────────────

const REGISTRY = new Map();

function register(name, scopes, resolver) {
  if (REGISTRY.has(name)) {
    throw new Error(`Variable "${name}" is already registered.`);
  }
  REGISTRY.set(name, Object.freeze({ scopes, resolver }));
}

/**
 * Register many at once.
 * Each entry: [name, scopesArray, resolverFn]
 */
function registerMany(definitions) {
  for (const [name, scopes, resolver] of definitions) register(name, scopes, resolver);
}

// ────────────────────────────────────────────────────────────
// Definitions (every variable from PART 07)
// ────────────────────────────────────────────────────────────

registerMany([
  // ── User & Member ──────────────────────────────────────────
  ['user.mention',    [UNIVERSAL], (c) => mentionOf(c.user)],
  ['user.username',   [UNIVERSAL], (c) => c.user?.username ?? null],
  ['user.tag',        [UNIVERSAL], (c) => c.user?.tag ?? null],
  ['user.id',         [UNIVERSAL], (c) => c.user?.id ?? null],
  ['user.avatar',     [UNIVERSAL], (c) => {
    if (!c.user) return null;
    if (typeof c.user.displayAvatarURL === 'function') {
      return c.user.displayAvatarURL({ size: 256, extension: 'png' });
    }
    return null;
  }],
  ['user.nick',       [UNIVERSAL], (c) => c.member?.nickname ?? c.user?.username ?? null],
  ['user1',           ['game', 'utility'], (c) => mentionOf(c.user1)],
  ['user2',           ['game', 'utility'], (c) => mentionOf(c.user2)],
  ['percent',         ['game', 'giveaway'], (c) => {
    if (c.percent == null) return null;
    return typeof c.percent === 'number' ? `${c.percent}%` : String(c.percent);
  }],

  // ── Server & Channel ───────────────────────────────────────
  ['server.name',        [UNIVERSAL], (c) => c.guild?.name ?? null],
  ['server.id',          [UNIVERSAL], (c) => c.guild?.id ?? null],
  ['server.memberCount', [UNIVERSAL], (c) => c.guild?.memberCount != null ? String(c.guild.memberCount) : null],
  ['member.count',       [UNIVERSAL], (c) => c.guild?.memberCount != null ? String(c.guild.memberCount) : null],
  ['server.onlineCount', [UNIVERSAL], (c) => {
    const members = c.guild?.members?.cache;
    if (!members) return null;
    const online = members.filter((m) => m.presence?.status && m.presence.status !== 'offline').size;
    return String(online);
  }],
  ['server.boosts',      [UNIVERSAL], (c) => c.guild?.premiumSubscriptionCount != null
    ? String(c.guild.premiumSubscriptionCount) : null],
  ['channel.mention',    [UNIVERSAL], (c) => c.channel ? `<#${c.channel.id}>` : null],
  ['channel.name',       [UNIVERSAL], (c) => c.channel?.name ?? null],
  ['vc.name',            ['temp_voice'], (c) => c.voiceChannel?.name ?? null],

  // ── Role & Faction ─────────────────────────────────────────
  ['role.name',     ['autorole', 'reaction_role', 'temp_role', 'persistent_role', 'tag_role', 'faction', 'shop'],
                    (c) => c.role?.name ?? null],
  ['role.mention',  ['autorole', 'reaction_role', 'temp_role', 'persistent_role', 'tag_role'],
                    (c) => c.role ? `<@&${c.role.id}>` : null],
  ['role.duration', ['temp_role'], (c) => {
    if (c.roleDurationFormatted) return c.roleDurationFormatted;
    if (c.roleDuration == null) return null;
    return typeof c.roleDuration === 'number' ? formatDuration(c.roleDuration) : String(c.roleDuration);
  }],
  ['faction.name',  ['faction'], (c) => c.factionName ?? null],
  ['color.role',    ['utility'], (c) => c.colorRole?.name ?? null],

  // ── Bot, Command, Message ──────────────────────────────────
  ['bot.name', [UNIVERSAL], (c) => c.botName ?? null],
  ['bot.ping', [UNIVERSAL], (c) => {
    if (c.botPing == null) return null;
    return typeof c.botPing === 'number' ? `${Math.round(c.botPing)}ms` : String(c.botPing);
  }],
  ['prefix',           [UNIVERSAL], (c) => c.prefix ?? null],
  ['command.name',     ['custom_command', 'slash_command'], (c) => c.commandName ?? null],
  ['args',             ['custom_command', 'slash_command', 'auto_responder'], (c) => c.args ?? null],
  ['trigger',          ['auto_responder'], (c) => c.trigger ?? null],
  ['keyword',          ['auto_responder'], (c) => c.keyword ?? null],
  ['response',         ['auto_responder'], (c) => c.response ?? null],
  ['tag.name',         ['tag'], (c) => c.tagName ?? null],
  ['thread.name',      ['auto_thread'], (c) => c.threadName ?? null],
  ['embed.title',      ['custom_command', 'sticky'], (c) => c.embedTitle ?? null],
  ['message.content',  ['auto_responder', 'tag'], (c) => c.messageContent ?? null],
  ['before.content',   ['log'], (c) => c.beforeContent ?? null],
  ['after.content',    ['log'], (c) => c.afterContent ?? null],
  ['author.tag',       ['log', 'moderation', 'starboard'], (c) => c.authorTag ?? null],
  ['message.link',     ['starboard', 'log'], (c) => c.messageLink ?? null],
  ['count',            ['log', 'moderation'], (c) => c.count != null ? String(c.count) : null],

  // ── Moderation & Security ──────────────────────────────────
  ['case.id',           ['moderation', 'ban_announcement'], (c) => c.caseId != null ? String(c.caseId) : null],
  ['moderator.mention', ['moderation', 'ban_announcement', 'timeout_announcement'], (c) => mentionOf(c.moderator)],
  ['moderator.tag',     ['moderation', 'ban_announcement', 'timeout_announcement'], (c) => c.moderator?.tag ?? null],
  ['target.mention',    ['moderation', 'ban_announcement', 'timeout_announcement'], (c) => mentionOf(c.target)],
  ['reason',            ['moderation', 'ban_announcement', 'timeout_announcement', 'warn_announcement'],
                        (c) => c.reason ?? null],
  ['duration',          ['moderation', 'timeout', 'temp_role'], (c) => {
    if (c.durationFormatted) return c.durationFormatted;
    if (c.duration == null) return null;
    return typeof c.duration === 'number' ? formatDuration(c.duration) : String(c.duration);
  }],
  ['warns.count',       ['moderation', 'warn_announcement'], (c) => c.warnsCount != null ? String(c.warnsCount) : null],
  ['violation.type',    ['automod'], (c) => c.violationType ?? null],
  ['honeypot.channel',  ['honeypot'], (c) => c.honeypotChannel ? `<#${c.honeypotChannel.id}>` : null],
  ['slowmode.delay',    ['moderation'], (c) => {
    if (c.slowmodeDelay == null) return null;
    return typeof c.slowmodeDelay === 'number' ? `${c.slowmodeDelay}s` : String(c.slowmodeDelay);
  }],

  // ── Economy & Leveling ─────────────────────────────────────
  ['wallet',     ['economy'], (c) => c.wallet != null ? String(c.wallet) : null],
  ['bank',       ['economy'], (c) => c.bank != null ? String(c.bank) : null],
  ['currency',   ['economy', 'shop'], (c) => c.currency ?? null],
  ['amount',     ['economy'], (c) => c.amount != null ? String(c.amount) : null],
  ['fine',       ['economy'], (c) => c.fine != null ? String(c.fine) : null],
  ['cooldown',   ['economy', 'custom_command'], (c) => {
    if (c.cooldownFormatted) return c.cooldownFormatted;
    if (c.cooldown == null) return null;
    return typeof c.cooldown === 'number' ? formatDuration(c.cooldown) : String(c.cooldown);
  }],
  ['level',      ['level', 'level_up', 'economy'], (c) => c.level != null ? String(c.level) : null],
  ['xp',         ['level', 'level_up'], (c) => c.xp != null ? String(c.xp) : null],
  ['rank',       ['level', 'level_up', 'economy'], (c) => c.rank != null ? String(c.rank) : null],
  ['points',     ['level'], (c) => c.points != null ? String(c.points) : null],
  ['stars',      ['starboard'], (c) => c.stars != null ? String(c.stars) : null],
  ['item.name',  ['shop'], (c) => c.itemName ?? null],
  ['item.price', ['shop'], (c) => c.itemPrice != null ? String(c.itemPrice) : null],
  ['stock',      ['shop'], (c) => c.stock != null ? String(c.stock) : null],

  // ── Events, Tickets, Giveaways, Forms ──────────────────────
  ['ticket.id',     ['ticket'], (c) => c.ticketId ?? null],
  ['ticket.number', ['ticket'], (c) => c.ticketNumber != null ? String(c.ticketNumber) : null],
  ['ticket.opener', ['ticket'], (c) => mentionOf(c.ticketOpener)],
  ['prize',         ['giveaway'], (c) => c.prize ?? null],
  ['winners',       ['giveaway'], (c) => c.winnersFormatted ?? null],
  ['ends_at',       ['giveaway', 'calendar'], (c) => c.endsAtFormatted ?? null],
  ['form.answer',   ['form'], (c) => c.formAnswer ?? null],
  ['event.title',   ['calendar'], (c) => c.eventTitle ?? null],
  ['event.time',    ['calendar'], (c) => c.eventTimeFormatted ?? null],
  ['birthday.user', ['birthday'], (c) => mentionOf(c.birthdayUser)],
  ['game.winner',   ['game'], (c) => mentionOf(c.gameWinner)],
  ['stat.value',    ['stat_channel'], (c) => c.statValue != null ? String(c.statValue) : null],

  // ── Social Feeds ───────────────────────────────────────────
  ['platform',     ['social_feed'], (c) => c.platform ?? null],
  ['creator.name', ['social_feed'], (c) => c.creatorName ?? null],
  ['title',        ['social_feed'], (c) => c.feedTitle ?? null],
  ['url',          ['social_feed'], (c) => c.feedUrl ?? null],
  ['artist.name',  ['social_feed'], (c) => c.artistName ?? null],
]);

// ────────────────────────────────────────────────────────────
// Resolution
// ────────────────────────────────────────────────────────────

const TOKEN_RE = /\{([a-zA-Z0-9_.]+)\}/g;

function isAllowed(definition, scope) {
  if (scope === undefined) return true;                          // unrestricted
  if (definition.scopes.includes(UNIVERSAL)) return true;
  if (Array.isArray(scope)) return scope.some((s) => definition.scopes.includes(s));
  return definition.scopes.includes(scope);
}

function resolveToken(name, ctx, scope) {
  const def = REGISTRY.get(name);
  if (!def) return null;
  if (!isAllowed(def, scope)) return null;
  try {
    const value = def.resolver(ctx ?? {});
    if (value === null || value === undefined) return null;
    return String(value);
  } catch {
    return null;
  }
}

export function parseString(template, ctx = {}, scope, fallback = '') {
  if (typeof template !== 'string' || template.length === 0) return template ?? '';
  return template.replace(TOKEN_RE, (_match, name) => {
    const resolved = resolveToken(name, ctx, scope);
    return resolved ?? fallback;
  });
}

export function parseValue(value, ctx = {}, scope, fallback = '') {
  if (typeof value === 'string') return parseString(value, ctx, scope, fallback);
  if (Array.isArray(value)) return value.map((v) => parseValue(v, ctx, scope, fallback));
  if (value && typeof value === 'object' && value.constructor === Object) {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = parseValue(v, ctx, scope, fallback);
    return out;
  }
  return value;
}

/** Generic entry point — accepts any shape (string, array, object). */
export function parse(input, ctx = {}, scope, fallback = '') {
  return parseValue(input, ctx, scope, fallback);
}

// ────────────────────────────────────────────────────────────
// Introspection (used by dashboard preview + docs)
// ────────────────────────────────────────────────────────────

export function getAvailableVariables(scope) {
  const names = [];
  for (const [name, def] of REGISTRY.entries()) {
    if (isAllowed(def, scope)) names.push(name);
  }
  return names.sort();
}

export function listAllVariables() {
  return Array.from(REGISTRY.entries()).map(([name, def]) => ({
    name,
    scopes: [...def.scopes],
  }));
}

export const VARIABLE_TOKEN_REGEX = TOKEN_RE;