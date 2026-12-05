/**
 * Nexus — channel_picker_ui.jsx
 *
 * Dropdown of channels in the current guild, grouped by category. Filters by
 * allowed channel types. Falls back to a raw ID input if the snapshot is
 * missing or stale (with a note explaining why).
 */

import { useId, useMemo, useState } from 'react';
import { useGuild } from '../layout/app_shell_ui.jsx';
import { useGuildSnapshot } from '../hooks/use_guild_snapshot.js';

// Discord ChannelType values we care about
const T = {
  text: 0,
  voice: 2,
  category: 4,
  announcement: 5,
  stage: 13,
  forum: 15,
  media: 16,
};

const DEFAULT_TYPES = [T.text, T.announcement, T.forum, T.media];

function typeLabel(type) {
  switch (type) {
    case T.text: return '#';
    case T.announcement: return '📢';
    case T.forum: return '💬';
    case T.media: return '🎞️';
    case T.voice: return '🔊';
    case T.stage: return '🎙️';
    case T.category: return '📁';
    default: return '#';
  }
}

export default function ChannelPicker({
  label,
  value,
  onChange,
  channelTypes = null,
  help,
  disabled = false,
  allowNone = true,
}) {
  const { guild } = useGuild();
  const { data, loading, error } = useGuildSnapshot(guild?.guildId);
  const id = useId();
  const [showRaw, setShowRaw] = useState(false);

  const allowed = channelTypes ?? DEFAULT_TYPES;

  const grouped = useMemo(() => {
    if (!data?.channels?.length) return [];
    const filtered = data.channels.filter((c) => allowed.includes(c.type));

    // Group children by parent category, sorting categories first
    const categories = filtered
      .filter((c) => c.type === T.category)
      .sort((a, b) => a.position - b.position);

    const byParent = new Map();
    for (const ch of filtered) {
      if (ch.type === T.category) continue;
      const key = ch.parentId ?? '__root__';
      if (!byParent.has(key)) byParent.set(key, []);
      byParent.get(key).push(ch);
    }
    for (const list of byParent.values()) list.sort((a, b) => a.position - b.position);

    const out = [];
    for (const [parentId, list] of byParent.entries()) {
      const parent = categories.find((c) => c.id === parentId);
      out.push({
        categoryName: parent?.name ?? 'Channels',
        channels: list,
      });
    }
    return out;
  }, [data, allowed]);

  if (loading) {
    return (
      <div className="space-y-1.5">
        {label && <span className="text-sm font-medium text-surface-200">{label}</span>}
        <div className="rounded-md border border-surface-400 bg-surface-100 px-3 py-2 text-sm text-surface-300">
          Loading channels…
        </div>
      </div>
    );
  }

  if (error || !data?.channels?.length || showRaw) {
    return (
      <div className="space-y-1.5">
        {label && <span className="text-sm font-medium text-surface-200">{label}</span>}
        <input
          type="text"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value.trim() || null)}
          placeholder="Channel ID (17-20 digits)"
          disabled={disabled}
          className="w-full rounded-md border border-surface-400 bg-surface-100 px-3 py-2 text-sm font-mono text-surface-50 focus:outline-none focus:ring-2 focus:ring-nexus-500"
        />
        <div className="flex items-center justify-between">
          <p className="text-xs text-surface-300">
            {error ? 'Channel list unavailable — enter the ID manually.' :
              data?.missing ? 'Channel list not yet synchronized — the bot is preparing it.' :
              'Entering a raw ID.'}
          </p>
          {grouped.length > 0 && (
            <button
              type="button"
              onClick={() => setShowRaw(false)}
              className="text-xs text-nexus-300 hover:underline"
            >
              Use dropdown
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {label && <label htmlFor={id} className="text-sm font-medium text-surface-200">{label}</label>}
      <div className="flex gap-2">
        <select
          id={id}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value || null)}
          disabled={disabled}
          className="flex-1 rounded-md border border-surface-400 bg-surface-100 px-3 py-2 text-sm text-surface-50 focus:outline-none focus:ring-2 focus:ring-nexus-500"
        >
          {allowNone && <option value="">— none —</option>}
          {grouped.map((group) => (
            <optgroup key={group.categoryName} label={group.categoryName}>
              {group.channels.map((c) => (
                <option key={c.id} value={c.id}>
                  {typeLabel(c.type)} {c.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setShowRaw(true)}
          className="shrink-0 rounded-md border border-surface-400 bg-surface-100 px-2.5 text-xs text-surface-300 hover:bg-surface-200"
          title="Enter a raw ID instead"
        >
          ID
        </button>
      </div>
      {help && <p className="text-xs text-surface-300">{help}</p>}
      {data?.stale && (
        <p className="text-xs text-amber-300">Channel list may be a few minutes stale.</p>
      )}
    </div>
  );
}