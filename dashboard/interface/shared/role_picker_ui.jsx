/**
 * Nexus — role_picker_ui.jsx
 *
 * Role pickers driven by the live guild snapshot.
 *   <RolePicker value onChange />          — single role
 *   <RolePicker multiple value onChange /> — array of role IDs, chips + add/remove
 */

import { useId, useMemo, useState } from 'react';
import { useGuild } from '../layout/app_shell_ui.jsx';
import { useGuildSnapshot } from '../hooks/use_guild_snapshot.js';

function RoleChip({ role, onRemove }) {
  const color = role?.color ? `#${role.color.toString(16).padStart(6, '0')}` : null;
  return (
    <span className="inline-flex items-center gap-1 rounded bg-nexus-700/60 px-2 py-0.5 text-xs font-mono text-nexus-100">
      {color && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />}
      {role?.name ?? 'Unknown'}
      <button type="button" onClick={onRemove} className="hover:text-red-300">✕</button>
    </span>
  );
}

export default function RolePicker({
  label = 'Roles',
  value,
  onChange,
  multiple = false,
  help = null,
  disabled = false,
  allowNone = true,
}) {
  const { guild } = useGuild();
  const { data, loading, error } = useGuildSnapshot(guild?.guildId);
  const id = useId();
  const [showRaw, setShowRaw] = useState(false);
  const [rawInput, setRawInput] = useState('');

  const roles = data?.roles ?? [];

  // Strip managed/booster roles from the manual picker unless explicitly listed
  const pickableRoles = useMemo(
    () => roles.filter((r) => !r.managed),
    [roles],
  );

  const valueArray = multiple
    ? Array.isArray(value) ? value : []
    : value ? [value] : [];

  const addRole = (roleId) => {
    if (!roleId) return;
    if (multiple) {
      if (!valueArray.includes(roleId)) onChange([...valueArray, roleId]);
    } else {
      onChange(roleId);
    }
  };

  const removeRole = (roleId) => {
    if (multiple) onChange(valueArray.filter((id) => id !== roleId));
    else onChange(null);
  };

  if (loading) {
    return (
      <div className="space-y-1.5">
        <span className="text-sm font-medium text-surface-200">{label}</span>
        <div className="rounded-md border border-surface-400 bg-surface-100 px-3 py-2 text-sm text-surface-300">
          Loading roles…
        </div>
      </div>
    );
  }

  if (error || roles.length === 0 || showRaw) {
    return (
      <div className="space-y-2">
        <span className="text-sm font-medium text-surface-200">{label}</span>
        <div className="flex flex-wrap gap-1.5">
          {valueArray.length === 0 ? (
            <span className="text-xs text-surface-300 italic">None selected.</span>
          ) : (
            valueArray.map((rid) => (
              <RoleChip
                key={rid}
                role={roles.find((r) => r.id === rid) ?? { name: rid }}
                onRemove={() => removeRole(rid)}
              />
            ))
          )}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder="Role ID (17-20 digits)"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (/^\d{17,20}$/.test(rawInput.trim())) {
                  addRole(rawInput.trim());
                  setRawInput('');
                }
              }
            }}
            className="flex-1 rounded-md border border-surface-400 bg-surface-100 px-3 py-2 text-sm font-mono text-surface-50"
          />
          <button
            type="button"
            onClick={() => {
              if (/^\d{17,20}$/.test(rawInput.trim())) {
                addRole(rawInput.trim());
                setRawInput('');
              }
            }}
            disabled={!/^\d{17,20}$/.test(rawInput.trim())}
            className="shrink-0 rounded-md border border-surface-400 bg-surface-100 px-3 text-sm text-surface-100 hover:bg-surface-200 disabled:opacity-50"
          >
            Add
          </button>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-xs text-surface-300">
            {error ? 'Role list unavailable — enter ID manually.' :
              data?.missing ? 'Role list not yet synchronized — the bot is preparing it.' :
              'Entering raw ID.'}
          </p>
          {pickableRoles.length > 0 && (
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
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium text-surface-200">{label}</label>
        <button
          type="button"
          onClick={() => setShowRaw(true)}
          className="text-xs text-surface-300 hover:text-white"
          title="Enter a raw role ID"
        >
          Enter ID
        </button>
      </div>

      {multiple && (
        <div className="flex flex-wrap gap-1.5">
          {valueArray.length === 0 ? (
            <span className="text-xs text-surface-300 italic">None selected.</span>
          ) : (
            valueArray.map((rid) => (
              <RoleChip
                key={rid}
                role={pickableRoles.find((r) => r.id === rid) ?? { name: rid }}
                onRemove={() => removeRole(rid)}
              />
            ))
          )}
        </div>
      )}

      <select
        id={id}
        value={multiple ? '' : (value ?? '')}
        onChange={(e) => {
          if (e.target.value) {
            addRole(e.target.value);
            if (multiple) e.target.value = '';
          } else if (!multiple && allowNone) {
            onChange(null);
          }
        }}
        disabled={disabled}
        className="w-full rounded-md border border-surface-400 bg-surface-100 px-3 py-2 text-sm text-surface-50 focus:outline-none focus:ring-2 focus:ring-nexus-500"
      >
        {allowNone && !multiple && <option value="">— none —</option>}
        {multiple && <option value="">+ Add role</option>}
        {pickableRoles.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
            {multiple && valueArray.includes(r.id) ? '  (added)' : ''}
          </option>
        ))}
      </select>

      {help && <p className="text-xs text-surface-300">{help}</p>}
      {data?.stale && (
        <p className="text-xs text-amber-300">Role list may be a few minutes stale.</p>
      )}
    </div>
  );
}