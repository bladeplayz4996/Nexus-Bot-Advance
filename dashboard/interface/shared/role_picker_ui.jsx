
/**
 * Nexus — role_picker_ui.jsx
 *
 * Premium multi-select role ID picker.
 * Preserves the existing ID-based selection logic and component API.
 */

import { useState } from 'react';
import { TextInput } from './form_field_ui.jsx';

export default function RolePicker({
  label = 'Roles',
  values = [],
  onChange,
  placeholder = 'Enter Discord role ID',
  max = 25,
  help = null,
}) {
  const [input, setInput] = useState('');

  const isValidId = /^\d{17,20}$/.test(input.trim());
  const isFull = values.length >= max;

  const add = () => {
    const trimmed = input.trim();

    if (!/^\d{17,20}$/.test(trimmed)) return;

    if (values.includes(trimmed)) {
      setInput('');
      return;
    }

    if (values.length >= max) return;

    onChange([...values, trimmed]);
    setInput('');
  };

  const remove = (id) => {
    onChange(values.filter((v) => v !== id));
  };

  return (
    <div className="relative isolate space-y-4 overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#111c35] via-[#0c172d] to-[#091326] p-4 shadow-[0_12px_35px_rgba(0,0,0,0.22)] sm:p-5">

      {/* Ambient decoration */}
      <div className="pointer-events-none absolute -right-16 -top-20 h-44 w-44 rounded-full bg-blue-500/[0.09] blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-16 h-40 w-40 rounded-full bg-cyan-500/[0.07] blur-3xl" />

      <div className="relative flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-blue-400/20 bg-blue-500/10 text-blue-300">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-4 w-4"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path
                  d="M12 3.5 14.6 8.8 20.5 9.6 16.2 13.8 17.2 19.7 12 16.9 6.8 19.7 7.8 13.8 3.5 9.6 9.4 8.8 12 3.5Z"
                  strokeLinejoin="round"
                />
              </svg>
            </span>

            <span className="truncate text-sm font-semibold text-white">
              {label}
            </span>
          </div>

          <p className="mt-1 text-xs text-slate-400">
            Manage selected Discord role IDs
          </p>
        </div>

        <div className="shrink-0 rounded-xl border border-blue-400/20 bg-blue-500/10 px-3 py-2 text-right">
          <div className="font-mono text-sm font-bold tabular-nums text-blue-200">
            {values.length}
            <span className="text-blue-300/50">/{max}</span>
          </div>
          <div className="text-[9px] font-semibold uppercase tracking-wider text-blue-300/60">
            Selected
          </div>
        </div>
      </div>

      {/* Selected roles */}
      <div className="relative rounded-xl border border-white/[0.07] bg-black/15 p-3">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Selected roles
          </span>

          {values.length > 0 && (
            <span className="text-[10px] text-slate-500">
              {values.length} selected
            </span>
          )}
        </div>

        {values.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-white/[0.09] bg-white/[0.015] px-3 py-7 text-center">
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/80 text-slate-500">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <path
                  d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M23 11h-6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <p className="text-xs font-medium text-slate-300">
              No roles selected
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Add a Discord role ID below to get started
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {values.map((id) => (
              <span
                key={id}
                className="group inline-flex max-w-full items-center gap-2 rounded-lg border border-blue-400/20 bg-gradient-to-r from-blue-500/15 to-cyan-500/[0.07] px-3 py-2 text-xs shadow-sm transition-all duration-200 hover:border-blue-400/40 hover:shadow-[0_0_14px_rgba(59,130,246,0.10)]"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400 shadow-[0_0_7px_rgba(34,211,238,0.65)]" />

                <span className="max-w-[190px] truncate font-mono text-blue-100">
                  {id}
                </span>

                <button
                  type="button"
                  onClick={() => remove(id)}
                  className="ml-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-500/15 hover:text-red-300 focus:outline-none focus:ring-2 focus:ring-red-400/40"
                  title="Remove role"
                  aria-label={`Remove role ${id}`}
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    className="h-3.5 w-3.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path
                      d="m5 5 10 10M15 5 5 15"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Add role */}
      <div className="relative space-y-2">
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Add a role
        </label>

        <div className="flex items-stretch gap-2">
          <div className="min-w-0 flex-1">
            <TextInput
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={placeholder}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  add();
                }
              }}
            />
          </div>

          <button
            type="button"
            onClick={add}
            disabled={!isValidId || isFull}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-blue-400/30 bg-gradient-to-r from-blue-600 to-blue-500 px-4 text-xs font-semibold text-white shadow-lg shadow-blue-950/30 transition-all duration-200 hover:from-blue-500 hover:to-cyan-500 hover:shadow-blue-500/20 active:scale-[0.97] disabled:cursor-not-allowed disabled:border-white/[0.06] disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none"
          >
            <span className="text-base leading-none">+</span>
            Add
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className={`text-[10px] ${
            input.length === 0
              ? 'text-slate-500'
              : isValidId
                ? 'text-emerald-400'
                : 'text-amber-400'
          }`}>
            {input.length === 0
              ? 'Enter a valid 17–20 digit role ID'
              : isValidId
                ? 'Valid role ID'
                : 'Role ID must contain 17–20 digits'}
          </span>

          {isFull && (
            <span className="text-[10px] font-medium text-amber-400">
              Maximum reached
            </span>
          )}
        </div>
      </div>

      {help && (
        <div className="relative flex gap-2 rounded-lg border border-cyan-400/10 bg-cyan-400/[0.04] px-3 py-2.5">
          <span className="shrink-0 text-cyan-300">ⓘ</span>
          <p className="text-[11px] leading-relaxed text-slate-400">
            {help}
          </p>
        </div>
      )}
    </div>
  );
}
