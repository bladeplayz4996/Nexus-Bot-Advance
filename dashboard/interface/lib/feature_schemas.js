/**
 * Nexus — feature_schemas.js
 *
 * Single source of truth for dashboard feature forms. Each entry declares:
 *   label, description, scope (variable scope), defaultEnabled,
 *   fields: [{ name, type, label, description, default, options?, itemSchema?,
 *              dependsOn?, min?, max?, placeholder? }]
 *
 * Field types: text | textarea | number | boolean | select | channel | role
 *              | roles | color | messagePayload | list | duration | emoji
 */

export const FEATURE_SCHEMAS = {
  // ═══════════════════════════════════════════════════════════
  // MESSAGING
  // ═══════════════════════════════════════════════════════════

  welcome: {
    label: 'Welcome messages',
    description: 'Sent to a channel (and optionally by DM) when a member joins the server.',
    scope: 'welcome',
    fields: [
      { name: 'channelId', type: 'channel', label: 'Welcome channel',
        description: 'Channel where the welcome message is posted.' },
      { name: 'message', type: 'messagePayload', label: 'Welcome message',
        description: 'Supports variables like {user.mention} and {server.name}.' },
      { name: 'dmEnabled', type: 'boolean', label: 'Also send a welcome DM',
        description: 'DM delivery may fail if the user has DMs disabled — failures are logged silently.', default: false },
      { name: 'dmMessage', type: 'messagePayload', label: 'DM message',
        description: 'Sent only when the DM option above is enabled.', dependsOn: 'dmEnabled' },
      { name: 'cardEnabled', type: 'boolean', label: 'Attach welcome image card',
        description: 'Adds a canvas-rendered image below the embed.', default: false },
    ],
  },

  leave: {
    label: 'Leave messages',
    description: 'Posted when a member leaves the server.',
    scope: 'welcome',
    fields: [
      { name: 'channelId', type: 'channel', label: 'Leave channel' },
      { name: 'message', type: 'messagePayload', label: 'Leave message' },
    ],
  },

  ban_announcement: {
    label: 'Ban announcements',
    description: 'Posted when a member is banned. Case context is available as variables.',
    scope: 'ban_announcement',
    fields: [
      { name: 'channelId', type: 'channel', label: 'Announcement channel' },
      { name: 'message', type: 'messagePayload', label: 'Ban message' },
    ],
  },

  boost_announcement: {
    label: 'Boost announcements',
    description: 'Posted when a member boosts the server.',
    scope: 'boost',
    fields: [
      { name: 'channelId', type: 'channel', label: 'Announcement channel' },
      { name: 'message', type: 'messagePayload', label: 'Boost message' },
    ],
  },

  auto_responders: {
    label: 'Auto responders',
    description: 'Reply automatically when a keyword appears in a message.',
    scope: 'auto_responder',
    fields: [
      { name: 'responders', type: 'list', label: 'Responders',
        description: 'Each entry triggers one reply when its pattern matches.',
        itemSchema: [
          { name: 'trigger', type: 'text', label: 'Trigger', placeholder: 'e.g. hello' },
          { name: 'type', type: 'select', label: 'Match type', default: 'contains',
            options: [
              { value: 'contains', label: 'Contains' },
              { value: 'exact', label: 'Exact' },
              { value: 'starts', label: 'Starts with' },
              { value: 'regex', label: 'Regex (advanced)' },
            ] },
          { name: 'caseSensitive', type: 'boolean', label: 'Case sensitive', default: false },
          { name: 'reply', type: 'messagePayload', label: 'Response' },
        ] },
    ],
  },

  auto_threads: {
    label: 'Auto threads',
    description: 'Creates a thread for every message in the listed channels.',
    scope: 'auto_thread',
    fields: [
      { name: 'threads', type: 'list', label: 'Channels',
        itemSchema: [
          { name: 'channelId', type: 'channel', label: 'Channel' },
          { name: 'nameFormat', type: 'text', label: 'Thread name format', placeholder: '{user.nick}' },
          { name: 'autoArchiveMinutes', type: 'select', label: 'Auto-archive', default: '1440',
            options: [
              { value: '60', label: '1 hour' },
              { value: '1440', label: '1 day' },
              { value: '4320', label: '3 days' },
              { value: '10080', label: '1 week' },
            ] },
        ] },
    ],
  },

  sticky: {
    label: 'Sticky messages',
    description: 'Keep a message pinned to the bottom of a channel (reposts on new messages).',
    scope: 'sticky',
    fields: [
      { name: 'messages', type: 'list', label: 'Sticky messages',
        itemSchema: [
          { name: 'channelId', type: 'channel', label: 'Channel' },
          { name: 'payload', type: 'messagePayload', label: 'Message' },
        ] },
    ],
  },

  tags: {
    label: 'Tags',
    description: 'Reusable message snippets triggered by a prefix (e.g. ?rules).',
    scope: 'tag',
    fields: [
      { name: 'trigger', type: 'text', label: 'Trigger prefix',
        description: 'Character(s) that start a tag call.', default: '?', placeholder: '?' },
    ],
  },

  tickets: {
    label: 'Ticketing',
    description: 'Support ticket system with channel creation, claiming, and transcripts.',
    scope: 'ticket',
    fields: [
      { name: 'panelChannelId', type: 'channel', label: 'Panel channel',
        description: 'Channel where the "Open Ticket" panel is posted.' },
      { name: 'categoryId', type: 'channel', label: 'Ticket category',
        description: 'Category ID where ticket channels are created.' },
      { name: 'supportRoles', type: 'roles', label: 'Support roles',
        description: 'Roles with access to every ticket channel.' },
      { name: 'maxOpenPerUser', type: 'number', label: 'Max open tickets per user',
        default: 1, min: 1, max: 10 },
      { name: 'namingFormat', type: 'text', label: 'Channel name format',
        default: 'ticket-{ticket.number}', placeholder: 'ticket-{ticket.number}' },
      { name: 'transcriptChannelId', type: 'channel', label: 'Transcript log channel' },
      { name: 'panel', type: 'messagePayload', label: 'Panel message' },
      { name: 'ticketMessage', type: 'messagePayload', label: 'Initial ticket message' },
    ],
  },

  giveaways: {
    label: 'Giveaways',
    description: 'Default configuration for giveaway commands.',
    scope: 'giveaway',
    fields: [
      { name: 'defaultDurationMinutes', type: 'number', label: 'Default duration (minutes)',
        default: 60, min: 1 },
      { name: 'defaultWinnerCount', type: 'number', label: 'Default winner count',
        default: 1, min: 1 },
      { name: 'defaultChannelId', type: 'channel', label: 'Default channel' },
    ],
  },

  forms: {
    label: 'Forms',
    description: 'Application forms with modal submission and reviewer channel.',
    scope: 'form',
    fields: [
      { name: 'reviewChannelId', type: 'channel', label: 'Review channel',
        description: 'Where submitted form answers are posted for staff review.' },
    ],
  },

  calendar: {
    label: 'Server calendar',
    description: 'Scheduled announcements with automatic reminders.',
    scope: 'calendar',
    fields: [
      { name: 'defaultChannelId', type: 'channel', label: 'Default announcement channel' },
      { name: 'defaultReminderMinutes', type: 'number', label: 'Default reminder (minutes before)',
        default: 60, min: 0 },
    ],
  },

  templates: {
    label: 'Templates',
    description: 'Saved message payloads reusable across features.',
    scope: 'custom_command',
    fields: [
      { name: 'saved', type: 'list', label: 'Saved templates',
        itemSchema: [
          { name: 'name', type: 'text', label: 'Template name' },
          { name: 'payload', type: 'messagePayload', label: 'Payload' },
        ] },
    ],
  },

  actions: {
    label: 'Automated actions',
    description: 'Trigger actions when events happen (member joins, messages sent).',
    scope: 'auto_responder',
    fields: [
      { name: 'rules', type: 'list', label: 'Rules',
        itemSchema: [
          { name: 'event', type: 'select', label: 'Event', default: 'guildMemberAdd',
            options: [
              { value: 'guildMemberAdd', label: 'Member joins' },
              { value: 'guildMemberRemove', label: 'Member leaves' },
              { value: 'messageCreate', label: 'Message sent' },
            ] },
          { name: 'channelId', type: 'channel', label: 'Action channel (for sendMessage)' },
          { name: 'roleId', type: 'role', label: 'Role (for addRole/removeRole)' },
          { name: 'payload', type: 'messagePayload', label: 'Message (optional)' },
        ] },
    ],
  },

  // ═══════════════════════════════════════════════════════════
  // ENGAGEMENT
  // ═══════════════════════════════════════════════════════════

  levels: {
    label: 'Leveling',
    description: 'XP system with level-up announcements and role rewards.',
    scope: 'level_up',
    fields: [
      { name: 'xpMin', type: 'number', label: 'Minimum XP per message', default: 15, min: 0 },
      { name: 'xpMax', type: 'number', label: 'Maximum XP per message', default: 25, min: 0 },
      { name: 'cooldownMs', type: 'duration', label: 'XP cooldown', default: 60000 },
      { name: 'levelUpChannelId', type: 'channel', label: 'Level-up announcement channel',
        description: 'Leave blank to announce in the channel where the level-up occurred.' },
      { name: 'levelUpMessage', type: 'messagePayload', label: 'Level-up message' },
      { name: 'rewardRoles', type: 'list', label: 'Role rewards',
        description: 'Roles granted automatically at specific levels.',
        itemSchema: [
          { name: 'level', type: 'number', label: 'Level', min: 0 },
          { name: 'roleId', type: 'role', label: 'Role' },
        ] },
    ],
  },

  starboard: {
    label: 'Starboard',
    description: 'Repost messages that reach a reaction threshold.',
    scope: 'starboard',
    fields: [
      { name: 'channelId', type: 'channel', label: 'Starboard channel' },
      { name: 'emoji', type: 'emoji', label: 'Reaction emoji', default: '⭐' },
      { name: 'threshold', type: 'number', label: 'Star threshold', default: 3, min: 1, max: 100 },
    ],
  },

  birthdays: {
    label: 'Birthdays',
    description: 'Announce member birthdays automatically.',
    scope: 'birthday',
    fields: [
      { name: 'channelId', type: 'channel', label: 'Announcement channel' },
      { name: 'roleId', type: 'role', label: 'Birthday role', description: 'Optional role granted on the birthday.' },
      { name: 'message', type: 'messagePayload', label: 'Announcement message' },
    ],
  },

  temp_voice: {
    label: 'Temporary voice',
    description: 'Join-to-create temporary voice channels.',
    scope: 'temp_voice',
    fields: [
      { name: 'lobbyChannelId', type: 'channel', label: 'Lobby channel',
        description: 'Users who join this voice channel get their own temporary VC.' },
      { name: 'categoryId', type: 'channel', label: 'Category', description: 'Category for created channels (optional).' },
      { name: 'nameFormat', type: 'text', label: 'Channel name format',
        default: "{user.nick}'s VC", placeholder: "{user.nick}'s VC" },
    ],
  },

  stat_channels: {
    label: 'Statistics channels',
    description: 'Live counter channels (Members, Online, Boosts, Bots, Roles). Managed via /statschannel.',
    fields: [],
  },

  voice_text_link: {
    label: 'Voice-text linking',
    description: 'Grant text channel access to members in a linked voice channel.',
    scope: 'temp_voice',
    fields: [
      { name: 'links', type: 'list', label: 'Voice → text links',
        itemSchema: [
          { name: 'voiceChannelId', type: 'channel', label: 'Voice channel' },
          { name: 'textChannelId', type: 'channel', label: 'Text channel' },
        ] },
    ],
  },

  // ═══════════════════════════════════════════════════════════
  // ROLES
  // ═══════════════════════════════════════════════════════════

   auto_roles: {
    label: 'Auto roles',
    description: 'Roles granted automatically when a member joins.',
    scope: 'autorole',
    fields: [
      { name: 'roles', type: 'list', label: 'Auto roles',
        itemSchema: [
          { name: 'roleId', type: 'role', label: 'Role' },
          { name: 'delayMs', type: 'duration', label: 'Delay (leave 0 to assign instantly)', default: 0 },
        ] },
    ],
  },

  reaction_roles: {
    label: 'Reaction role panels',
    description: 'Interactive button or dropdown panels. Panels are created via /reactionrole.',
    fields: [
      { name: 'defaultMode', type: 'select', label: 'Default panel mode', default: 'multi',
        options: [
          { value: 'multi', label: 'Multi-select (buttons)' },
          { value: 'single', label: 'Single-select (buttons)' },
          { value: 'dropdown', label: 'Dropdown menu' },
        ] },
    ],
  },

  persistent_roles: {
    label: 'Persistent roles',
    description: 'Roles re-granted automatically when a member rejoins.',
    scope: 'persistent_role',
    fields: [
      { name: 'roles', type: 'roles', label: 'Tracked roles' },
    ],
  },

  tag_role: {
    label: 'Tag role',
    description: 'Grant a role when a member\'s custom status contains a specific tag.',
    scope: 'tag_role',
    fields: [
      { name: 'roleId', type: 'role', label: 'Role to grant' },
      { name: 'tag', type: 'text', label: 'Required tag', placeholder: 'e.g. nexus' },
    ],
  },

  factions: {
    label: 'Factions',
    description: 'Team roles with automatic swap on switch. Members use /faction join.',
    scope: 'faction',
    fields: [
      { name: 'factions', type: 'list', label: 'Factions',
        itemSchema: [
          { name: 'name', type: 'text', label: 'Faction name' },
          { name: 'roleId', type: 'role', label: 'Role' },
        ] },
    ],
  },

  // ═══════════════════════════════════════════════════════════
  // MODERATION
  // ═══════════════════════════════════════════════════════════

  automod: {
    label: 'Heat automod',
    description: 'Heat-scored content filter — spam, mentions, invites, phishing, wall-of-text.',
    scope: 'automod',
    fields: [
      { name: 'threshold', type: 'number', label: 'Heat threshold', default: 100, min: 1,
        description: 'A message is actioned when its heat score reaches this value.' },
      { name: 'action', type: 'select', label: 'Action', default: 'delete',
        options: [
          { value: 'delete', label: 'Delete message only' },
          { value: 'warn', label: 'Warn user' },
          { value: 'timeout', label: 'Timeout user' },
          { value: 'kick', label: 'Kick user' },
          { value: 'ban', label: 'Ban user' },
        ] },
      { name: 'timeoutMs', type: 'duration', label: 'Timeout duration', default: 300000,
        dependsOn: 'action' },
      { name: 'logChannelId', type: 'channel', label: 'Automod log channel' },
      { name: 'mentionLimit', type: 'number', label: 'Mention limit per message', default: 5, min: 1 },
      { name: 'emojiLimit', type: 'number', label: 'Emoji limit per message', default: 8, min: 1 },
      { name: 'newlineLimit', type: 'number', label: 'Max newlines', default: 10, min: 1 },
      { name: 'blacklist', type: 'textarea', label: 'Banned words',
        description: 'One word/phrase per line.',
        default: '' },
    ],
  },

  anti_nuke: {
    label: 'Anti-nuke',
    description: 'Detect destructive admin bursts via audit-log heat windows.',
    scope: 'moderation',
    fields: [
      { name: 'action', type: 'select', label: 'Action on trigger', default: 'quarantine',
        options: [
          { value: 'quarantine', label: 'Quarantine' },
          { value: 'derole', label: 'Remove all roles' },
          { value: 'kick', label: 'Kick' },
          { value: 'ban', label: 'Ban' },
        ] },
      { name: 'monitorAdmins', type: 'boolean', label: 'Monitor admins too',
        description: 'By default admins are exempt. Enable to include them in detection.',
        default: false },
      { name: 'logChannelId', type: 'channel', label: 'Anti-nuke log channel' },
    ],
  },

  anti_raid: {
    label: 'Anti-raid & join gate',
    description: 'Detect raid joins and gate suspicious accounts on entry.',
    scope: 'moderation',
    fields: [
      { name: 'minAccountAgeDays', type: 'number', label: 'Minimum account age (days)', default: 0, min: 0 },
      { name: 'blockDefaultAvatar', type: 'boolean', label: 'Block accounts with default avatar', default: false },
      { name: 'blockInviteUsernames', type: 'boolean', label: 'Block invite-like usernames', default: false },
      { name: 'verifyNewMembers', type: 'boolean', label: 'Require verification on join', default: false },
      { name: 'action', type: 'select', label: 'Action on rule match', default: 'kick',
        options: [
          { value: 'kick', label: 'Kick' },
          { value: 'quarantine', label: 'Quarantine' },
          { value: 'ban', label: 'Ban' },
        ] },
      { name: 'raidWindowSeconds', type: 'number', label: 'Raid detection window (seconds)', default: 30, min: 5 },
      { name: 'raidJoinThreshold', type: 'number', label: 'Joins in window to trigger raid mode', default: 10, min: 3 },
      { name: 'raidAction', type: 'select', label: 'Raid response', default: 'panic',
        options: [
          { value: 'panic', label: 'Panic mode (lock all + revoke invites)' },
          { value: 'lockdown', label: 'Channel lockdown only' },
          { value: 'quarantine', label: 'Quarantine all new joins' },
        ] },
      { name: 'pingRaidEnabled', type: 'boolean', label: 'Auto-panic on ping raid', default: false },
      { name: 'pingRaidThreshold', type: 'number', label: 'Ping-raid message threshold', default: 5, min: 3 },
    ],
  },

  verification: {
    label: 'Verification',
    description: 'Gate new members behind a button, captcha, or instant check.',
    scope: 'ticket',
    fields: [
      { name: 'method', type: 'select', label: 'Verification method', default: 'button',
        options: [
          { value: 'button', label: 'Click to verify' },
          { value: 'captcha', label: 'Captcha (image code)' },
          { value: 'instant', label: 'Instant (auto-verify)' },
        ] },
      { name: 'channelId', type: 'channel', label: 'Verification channel',
        description: 'Leave blank to deliver verification prompts by DM.' },
      { name: 'verifiedRoleId', type: 'role', label: 'Verified role', description: 'Granted on success.' },
      { name: 'unverifiedRoleId', type: 'role', label: 'Unverified role', description: 'Applied while pending.' },
      { name: 'welcomeMessage', type: 'textarea', label: 'Prompt message' },
      { name: 'kickAfterMinutes', type: 'number', label: 'Kick after (minutes)', default: 15, min: 1 },
      { name: 'kickOnFail', type: 'boolean', label: 'Kick on failed verification', default: true },
    ],
  },

  honeypot: {
    label: 'Honeypot',
    description: 'Trap channel — any non-exempt message triggers an action.',
    scope: 'honeypot',
    fields: [
      { name: 'channelId', type: 'channel', label: 'Honeypot channel' },
      { name: 'action', type: 'select', label: 'Action', default: 'ban',
        options: [
          { value: 'kick', label: 'Kick' },
          { value: 'timeout', label: 'Timeout' },
          { value: 'ban', label: 'Ban' },
        ] },
      { name: 'timeoutMs', type: 'duration', label: 'Timeout duration', default: 600000 },
      { name: 'exemptRoles', type: 'roles', label: 'Exempt roles' },
      { name: 'logChannelId', type: 'channel', label: 'Log channel' },
    ],
  },

  moderation: {
    label: 'Moderation',
    description: 'Default moderation behavior — DM users, require reasons, log channel.',
    scope: 'moderation',
    fields: [
      { name: 'logChannelId', type: 'channel', label: 'Moderation log channel' },
      { name: 'dmUser', type: 'boolean', label: 'DM users on punishment', default: true },
      { name: 'requireReason', type: 'boolean', label: 'Require reason for punishments', default: false },
    ],
  },

  warnings: {
    label: 'Warning escalation',
    description: 'Automatic actions after N warnings.',
    scope: 'warn_announcement',
    fields: [
      { name: 'escalation', type: 'list', label: 'Escalation rules',
        description: 'Applied in order; the first matching rule triggers.',
        itemSchema: [
          { name: 'warns', type: 'number', label: 'After N warnings', min: 1 },
          { name: 'action', type: 'select', label: 'Action', default: 'timeout',
            options: [
              { value: 'timeout', label: 'Timeout' },
              { value: 'kick', label: 'Kick' },
              { value: 'ban', label: 'Ban' },
            ] },
          { name: 'durationMs', type: 'duration', label: 'Timeout duration', default: 600000 },
        ] },
    ],
  },

  logs: {
    label: 'Event logs',
    description: 'Per-event log channels. Leave any channel blank to skip that event type.',
    scope: 'log',
    fields: [
      { name: 'channelId', type: 'channel', label: 'Fallback log channel',
        description: 'Used when a per-event channel below is not set.' },
      { name: 'channels.moderation', type: 'channel', label: 'Moderation events' },
      { name: 'channels.messageDelete', type: 'channel', label: 'Message deletions' },
      { name: 'channels.messageEdit', type: 'channel', label: 'Message edits' },
      { name: 'channels.bulkDelete', type: 'channel', label: 'Bulk deletions' },
      { name: 'channels.joinLeave', type: 'channel', label: 'Member join/leave' },
      { name: 'channels.role', type: 'channel', label: 'Role changes' },
      { name: 'channels.channel', type: 'channel', label: 'Channel changes' },
      { name: 'channels.voice', type: 'channel', label: 'Voice activity' },
      { name: 'channels.server', type: 'channel', label: 'Server changes' },
    ],
  },

  auto_purge: {
    label: 'Auto purge',
    description: 'Scheduled cleanup of old messages in designated channels.',
    scope: 'moderation',
    fields: [
      { name: 'channels', type: 'list', label: 'Channels',
        itemSchema: [
          { name: 'channelId', type: 'channel', label: 'Channel' },
          { name: 'keepCount', type: 'number', label: 'Keep newest N messages', default: 10, min: 1 },
          { name: 'maxAgeMs', type: 'duration', label: 'Only purge messages older than', default: 0 },
          { name: 'ignorePinned', type: 'boolean', label: 'Keep pinned messages', default: true },
        ] },
    ],
  },

  backups: {
    label: 'Backups',
    description: 'Create or schedule server snapshots. Manage via /backup.',
    fields: [
      { name: 'schedule.enabled', type: 'boolean', label: 'Enable scheduled backups', default: false },
      { name: 'schedule.intervalHours', type: 'number', label: 'Interval (hours)', default: 24, min: 1, max: 168 },
    ],
  },

  // ═══════════════════════════════════════════════════════════
  // ECONOMY
  // ═══════════════════════════════════════════════════════════

  economy: {
    label: 'Economy master settings',
    description: 'Currency name, wallet/bank starting balances, and bank capacity.',
    scope: 'economy',
    fields: [
      { name: 'currencyName', type: 'text', label: 'Currency name', default: 'Nexus Echo' },
      { name: 'currencySymbol', type: 'text', label: 'Currency symbol (emoji or short text)', default: '♏' },
      { name: 'startingWallet', type: 'number', label: 'Starting wallet', default: 100, min: 0 },
      { name: 'startingBank', type: 'number', label: 'Starting bank', default: 0, min: 0 },
      { name: 'bankCapacity', type: 'number', label: 'Bank capacity', default: 10000, min: 0,
        description: 'Maximum coins a member can store in the bank.' },
      { name: 'cooldowns.work', type: 'duration', label: 'Work cooldown', default: 3600000 },
      { name: 'cooldowns.daily', type: 'duration', label: 'Daily cooldown', default: 86400000 },
      { name: 'cooldowns.crime', type: 'duration', label: 'Crime cooldown', default: 7200000 },
      { name: 'cooldowns.rob', type: 'duration', label: 'Rob cooldown', default: 3600000 },
      { name: 'cooldowns.hunt', type: 'duration', label: 'Hunt cooldown', default: 1800000 },
      { name: 'cooldowns.fish', type: 'duration', label: 'Fish cooldown', default: 1800000 },
    ],
  },

  economy_earning: {
    label: 'Earning & risk',
    description: 'Payouts, success chances, and fines for earn commands.',
    scope: 'economy',
    fields: [
      { name: 'work.min', type: 'number', label: 'Work min payout', default: 50, min: 0 },
      { name: 'work.max', type: 'number', label: 'Work max payout', default: 250, min: 0 },
      { name: 'daily.amount', type: 'number', label: 'Daily base amount', default: 500, min: 0 },
      { name: 'daily.streakBonus', type: 'number', label: 'Daily streak bonus', default: 150, min: 0 },
      { name: 'crime.failChance', type: 'number', label: 'Crime fail chance (0-1)', default: 0.4, min: 0, max: 1 },
      { name: 'crime.min', type: 'number', label: 'Crime min payout', default: 150, min: 0 },
      { name: 'crime.max', type: 'number', label: 'Crime max payout', default: 800, min: 0 },
      { name: 'crime.fineMin', type: 'number', label: 'Crime fine min', default: 50, min: 0 },
      { name: 'crime.fineMax', type: 'number', label: 'Crime fine max', default: 400, min: 0 },
      { name: 'rob.successChance', type: 'number', label: 'Rob success chance (0-1)', default: 0.45, min: 0, max: 1 },
      { name: 'rob.minTargetWallet', type: 'number', label: 'Rob min target wallet', default: 100, min: 0 },
      { name: 'hunt.min', type: 'number', label: 'Hunt min payout', default: 20, min: 0 },
      { name: 'hunt.max', type: 'number', label: 'Hunt max payout', default: 180, min: 0 },
      { name: 'fish.min', type: 'number', label: 'Fish min payout', default: 15, min: 0 },
      { name: 'fish.max', type: 'number', label: 'Fish max payout', default: 220, min: 0 },
    ],
  },

  // ═══════════════════════════════════════════════════════════
  // SOCIAL FEEDS & UTILITIES
  // ═══════════════════════════════════════════════════════════

  social_feeds: {
    label: 'Social feeds',
    description: 'YouTube, Twitch, and RSS notifications. Feeds are managed via /socialfeed.',
    fields: [],
  },

  misc: {
    label: 'Miscellaneous',
    description: 'Small utility toggles.',
    scope: 'utility',
    fields: [
      { name: 'lovecalcEnabled', type: 'boolean', label: 'Enable /lovecalc', default: true },
      { name: 'afkEnabled', type: 'boolean', label: 'Enable /afk notifications', default: true },
    ],
  },
};

export function getFeatureSchema(key) {
  return FEATURE_SCHEMAS[key] ?? null;
}