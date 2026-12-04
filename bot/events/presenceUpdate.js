/**
 * Nexus — presenceUpdate.js
 *
 * Triggers tag-role evaluation when a member's custom status changes.
 * Fires often — we early-return if tag_role is not configured.
 */

import { Events } from 'discord.js';
import { evaluateTagRole } from '../features/role_engagement_feature.js';
import { logError } from '../global_addons/error_logger.js';

export default {
  name: Events.PresenceUpdate,
  async execute(_oldPresence, newPresence) {
    if (!newPresence?.guild) return;
    const member = newPresence.member;
    if (!member || member.user.bot) return;
    await evaluateTagRole(member).catch((err) =>
      logError(err, { action: 'events.presenceUpdate', guildId: member.guild.id, userId: member.id }),
    );
  },
};