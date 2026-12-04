/**
 * Nexus — nav_config.js
 *
 * The nine dashboard sections from PART 05 §3.
 * Adding a submenu item = one line here + one line in the section page switch.
 */

export const NAV_SECTIONS = [
  {
    key: 'general',
    label: 'General',
    icon: '⚙️',
    items: [
      { key: 'main', label: 'Main' },
      { key: 'settings', label: 'Settings' },
      { key: 'custom-profile', label: 'Custom Profile' },
      { key: 'role-connections', label: 'Role Connections' },
    ],
  },
  {
    key: 'messaging',
    label: 'Messaging',
    icon: '✉️',
    items: [
      { key: 'announcements-join', label: 'Join Messages' },
      { key: 'announcements-leave', label: 'Leave Messages' },
      { key: 'announcements-ban', label: 'Ban Messages' },
      { key: 'announcements-boost', label: 'Boost Messages' },
      { key: 'message-builder', label: 'Message Builder' },
      { key: 'templates', label: 'Templates' },
      { key: 'actions', label: 'Actions' },
      { key: 'auto-responders', label: 'Auto Responders' },
      { key: 'auto-threads', label: 'Auto Threads' },
      { key: 'sticky', label: 'Sticky Messages' },
      { key: 'ticketing', label: 'Ticketing' },
      { key: 'giveaways', label: 'Giveaways' },
      { key: 'forms', label: 'Forms' },
      { key: 'calendar', label: 'Server Calendar' },
      { key: 'tags', label: 'Tags' },
    ],
  },
  {
    key: 'commands',
    label: 'Commands',
    icon: '⌘',
    items: [
      { key: 'custom', label: 'Custom Commands' },
      { key: 'slash', label: 'Slash Commands' },
    ],
  },
  {
    key: 'engagement',
    label: 'Server Engagement',
    icon: '📊',
    items: [
      { key: 'levels', label: 'Levels' },
      { key: 'leaderboard', label: 'Leaderboard' },
      { key: 'stats', label: 'Stats' },
      { key: 'temp-voice', label: 'Temporary Voice' },
      { key: 'stat-channels', label: 'Statistics Channels' },
      { key: 'starboard', label: 'Starboard' },
      { key: 'birthdays', label: 'Birthdays' },
      { key: 'voice-text-link', label: 'Voice Text Linking' },
    ],
  },
  {
    key: 'roles',
    label: 'Roles',
    icon: '🎭',
    items: [
      { key: 'auto-roles', label: 'Auto Roles' },
      { key: 'reaction-roles', label: 'Reaction Roles' },
      { key: 'temp-roles', label: 'Temporary Roles' },
      { key: 'persistent-roles', label: 'Persistent Roles' },
      { key: 'tag-role', label: 'Tag Role' },
      { key: 'factions', label: 'Factions' },
    ],
  },
  {
    key: 'moderation',
    label: 'Moderation',
    icon: '🛡️',
    items: [
      { key: 'auto-nicks', label: 'Auto Nick' },
      { key: 'anti-nuke', label: 'Anti-Nuke' },
      { key: 'backups', label: 'Smart Backups' },
      { key: 'anti-raid', label: 'Anti-Raid' },
      { key: 'verification', label: 'Verification' },
      { key: 'automod', label: 'Automod' },
      { key: 'permits', label: 'Permits, Rescue Key & Appeals' },
      { key: 'honeypot', label: 'Honeypot' },
      { key: 'moderation', label: 'Moderation' },
      { key: 'warnings', label: 'Warnings' },
      { key: 'cases', label: 'Moderation Cases' },
      { key: 'logs', label: 'Logs' },
      { key: 'auto-purge', label: 'Auto Purge' },
      { key: 'slowmode', label: 'Slowmode' },
    ],
  },
  {
    key: 'social-feeds',
    label: 'Social Feeds',
    icon: '📡',
    items: [
      { key: 'youtube', label: 'YouTube' },
      { key: 'twitch', label: 'Twitch' },
    ],
  },
  {
    key: 'utilities',
    label: 'Utilities',
    icon: '🔧',
    items: [
      { key: 'lovecalc', label: 'LoveCalc' },
      { key: 'misc', label: 'Miscellaneous' },
      { key: 'audit', label: 'Audit Logs' },
    ],
  },
  {
    key: 'economy',
    label: 'Economy Engine',
    icon: '💰',
    items: [
      { key: 'master', label: 'Settings' },
      { key: 'earning', label: 'Earnings' },
      { key: 'shop', label: 'Shop' },
      { key: 'members', label: 'Members' },
    ],
  },
];

export const SECTION_BY_KEY = Object.fromEntries(NAV_SECTIONS.map((s) => [s.key, s]));

export function getItemMeta(sectionKey, itemKey) {
  const section = SECTION_BY_KEY[sectionKey];
  if (!section) return null;
  const item = section.items.find((i) => i.key === itemKey);
  if (!item) return null;
  return { section, item };
}

export function firstItemOf(sectionKey) {
  const section = SECTION_BY_KEY[sectionKey];
  return section?.items?.[0]?.key ?? null;
}