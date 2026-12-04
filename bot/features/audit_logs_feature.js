/**
 * Nexus — audit_logs_feature.js
 *
 * Query surface for AuditLog entries. Used by /auditlog and (later) the
 * dashboard's audit viewer.
 */

import { AuditLog } from '../../data/schemas/models/AuditLog.js';

export async function queryAuditLogs(guildId, { action = null, userId = null, limit = 15 } = {}) {
  const query = { guildId };
  if (action) query.action = { $regex: new RegExp(`^${action}`) };
  if (userId) query.userId = userId;

  const rows = await AuditLog.find(query).sort({ createdAt: -1 }).limit(limit).lean();
  return rows;
}

export function formatAuditRow(row) {
  const when = `<t:${Math.floor(new Date(row.createdAt).getTime() / 1000)}:R>`;
  const actor = row.userId ? `<@${row.userId}>` : 'system';
  const target = row.target ? ` → \`${row.target}\`` : '';
  return `**${row.action}** by ${actor}${target} ${when}`;
}