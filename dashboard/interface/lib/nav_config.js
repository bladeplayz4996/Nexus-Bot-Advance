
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
      { key: 'main', label: 'Main', icon: '🏠' },
      { key: 'settings', label: 'Settings', icon: '⚙️' },
      { key: 'custom-profile', label: 'Custom Profile', icon: '🪪' },
      { key: 'role-connections', label: 'Role Connections', icon: '🔗' },
    ],
  },
  {
    key: 'messaging',
    label: 'Messaging',
    icon: '✉️',
    items: [
      { key: 'announcements-join', label: 'Join Messages', icon: '👋' },
      { key: 'announcements-leave', label: 'Leave Messages', icon: '🚪' },
      { key: 'announcements-ban', label: 'Ban Messages', icon: '🚫' },
      { key: 'announcements-boost', label: 'Boost Messages', icon: '🚀' },
      { key: 'message-builder', label: 'Message Builder', icon: '📝' },
      { key: 'templates', label: 'Templates', icon: '📋' },
      { key: 'actions', label: 'Actions', icon: '⚡' },
      { key: 'auto-responders', label: 'Auto Responders', icon: '🤖' },
      { key: 'auto-threads', label: 'Auto Threads', icon: '🧵' },
      { key: 'sticky', label: 'Sticky Messages', icon: '📌' },
      { key: 'ticketing', label: 'Ticketing', icon: '🎫' },
      { key: 'giveaways', label: 'Giveaways', icon: '🎁' },
      { key: 'forms', label: 'Forms', icon: '📄' },
      { key: 'calendar', label: 'Server Calendar', icon: '📅' },
      { key: 'tags', label: 'Tags', icon: '🏷️' },
    ],
  },
  {
    key: 'commands',
    label: 'Commands',
    icon: '⌘',
    items: [
      { key: 'custom', label: 'Custom Commands', icon: '🛠️' },
      { key: 'slash', label: 'Slash Commands', icon: '⌨️' },
    ],
  },
  {
    key: 'engagement',
    label: 'Server Engagement',
    icon: '📊',
    items: [
      { key: 'levels', label: 'Levels', icon: '📈' },
      { key: 'leaderboard', label: 'Leaderboard', icon: '🏆' },
      { key: 'stats', label: 'Stats', icon: '📊' },
      { key: 'temp-voice', label: 'Temporary Voice', icon: '🎙️' },
      { key: 'stat-channels', label: 'Statistics Channels', icon: '📡' },
      { key: 'starboard', label: 'Starboard', icon: '⭐' },
      { key: 'birthdays', label: 'Birthdays', icon: '🎂' },
      { key: 'voice-text-link', label: 'Voice Text Linking', icon: '🔊' },
    ],
  },
  {
    key: 'roles',
    label: 'Roles',
    icon: '🎭',
    items: [
      { key: 'auto-roles', label: 'Auto Roles', icon: '🤖' },
      { key: 'reaction-roles', label: 'Reaction Roles', icon: '😀' },
      { key: 'temp-roles', label: 'Temporary Roles', icon: '⏳' },
      { key: 'persistent-roles', label: 'Persistent Roles', icon: '🔒' },
      { key: 'tag-role', label: 'Tag Role', icon: '🏷️' },
      { key: 'factions', label: 'Factions', icon: '⚔️' },
    ],
  },
  {
    key: 'moderation',
    label: 'Moderation',
    icon: '🛡️',
    items: [
      { key: 'auto-nicks', label: 'Auto Nick', icon: '✏️' },
      { key: 'anti-nuke', label: 'Anti-Nuke', icon: '☢️' },
      { key: 'backups', label: 'Smart Backups', icon: '💾' },
      { key: 'anti-raid', label: 'Anti-Raid', icon: '🚨' },
      { key: 'verification', label: 'Verification', icon: '✅' },
      { key: 'automod', label: 'Automod', icon: '🤖' },
      { key: 'permits', label: 'Permits, Rescue Key & Appeals', icon: '🔑' },
      { key: 'honeypot', label: 'Honeypot', icon: '🍯' },
      { key: 'moderation', label: 'Moderation', icon: '🛡️' },
      { key: 'warnings', label: 'Warnings', icon: '⚠️' },
      { key: 'cases', label: 'Moderation Cases', icon: '📁' },
      { key: 'logs', label: 'Logs', icon: '📜' },
      { key: 'auto-purge', label: 'Auto Purge', icon: '🧹' },
      { key: 'slowmode', label: 'Slowmode', icon: '🐢' },
    ],
  },
  {
    key: 'social-feeds',
    label: 'Social Feeds',
    icon: '📡',
    items: [
      { key: 'youtube', label: 'YouTube', icon: '▶️' },
      { key: 'twitch', label: 'Twitch', icon: '🟣' },
    ],
  },
  {
    key: 'utilities',
    label: 'Utilities',
    icon: '🔧',
    items: [
      { key: 'lovecalc', label: 'LoveCalc', icon: '❤️' },
      { key: 'misc', label: 'Miscellaneous', icon: '🧩' },
      { key: 'audit', label: 'Audit Logs', icon: '🔍' },
    ],
  },
  {
    key: 'economy',
    label: 'Economy Engine',
    icon: '💰',
    items: [
      { key: 'master', label: 'Settings', icon: '⚙️' },
      { key: 'earning', label: 'Earnings', icon: '💸' },
      { key: 'shop', label: 'Shop', icon: '🛒' },
      { key: 'members', label: 'Members', icon: '👥' },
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
