
/**
 * Nexus — message_input_ui.jsx
 *
 * Premium reusable message editor.
 * Existing mention, variable, keyboard and character-limit logic preserved.
 */

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { DISCORD_LIMITS } from '../../../bot/global_addons/discord_limits.js';

// ────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────

function detectTrigger(text, cursor) {
  let i = cursor - 1;

  while (i >= 0) {
    const ch = text[i];

    if (ch === '@' || ch === '#') {
      const query = text.slice(i + 1, cursor);
      if (/\s/.test(query)) return null;
      return { trigger: ch, startPos: i, query };
    }

    if (/\s/.test(ch)) return null;
    i--;
  }

  return null;
}

function mentionSyntaxFor(item) {
  if (item.type === 'user') return `<@${item.id}>`;
  if (item.type === 'role') return `<@&${item.id}>`;
  return `<#${item.id}>`;
}

function groupVariables(variables) {
  const groups = new Map();

  for (const v of variables) {
    const category = v.name.split('.')[0];

    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(v);
  }

  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

// ────────────────────────────────────────────────────────────
// Component
// ────────────────────────────────────────────────────────────

export default function MessageInput({
  label,
  value = '',
  onChange,
  placeholder = '',
  maxLength,
  multiline = false,
  rows = 3,
  showVariables = false,
  variableOptions = [],
  showMentions = false,
  mentionOptions = null,
  disabled = false,
  help = null,
}) {
  const id = useId();
  const inputRef = useRef(null);
  const popoverRef = useRef(null);

  const [suggestion, setSuggestion] = useState({
    open: false,
    trigger: null,
    startPos: -1,
    query: '',
    items: [],
    activeIndex: 0,
  });

  const [showVarPanel, setShowVarPanel] = useState(false);

  // Close variable panel on outside click
  useEffect(() => {
    function handleClick(e) {
      if (
        showVarPanel &&
        popoverRef.current &&
        !popoverRef.current.contains(e.target)
      ) {
        setShowVarPanel(false);
      }
    }

    if (showVarPanel) {
      document.addEventListener('mousedown', handleClick);
    }

    return () => document.removeEventListener('mousedown', handleClick);
  }, [showVarPanel]);

  const effectiveMax =
    maxLength ?? (multiline ? DISCORD_LIMITS.message.content : undefined);

  const overLimit = effectiveMax != null && value.length > effectiveMax;
  const nearLimit =
    effectiveMax != null &&
    !overLimit &&
    value.length / effectiveMax >= 0.9;

  const buildItems = useCallback(
    (trigger, query) => {
      if (!mentionOptions) return [];

      const q = query.toLowerCase();
      const items = [];

      if (trigger === '@') {
        for (const m of mentionOptions.members ?? []) {
          if (!m?.id) continue;

          const name = m.name ?? m.username ?? '';

          if (q === '' || name.toLowerCase().includes(q)) {
            items.push({ type: 'user', id: m.id, name });
            if (items.length >= 8) return items;
          }
        }

        for (const r of mentionOptions.roles ?? []) {
          if (!r?.id) continue;

          const name = r.name ?? '';

          if (q === '' || name.toLowerCase().includes(q)) {
            items.push({ type: 'role', id: r.id, name });
            if (items.length >= 8) return items;
          }
        }
      } else if (trigger === '#') {
        for (const c of mentionOptions.channels ?? []) {
          if (!c?.id) continue;

          const name = c.name ?? '';

          if (q === '' || name.toLowerCase().includes(q)) {
            items.push({ type: 'channel', id: c.id, name });
            if (items.length >= 8) return items;
          }
        }
      }

      return items;
    },
    [mentionOptions],
  );

  const handleChange = useCallback(
    (e) => {
      const next = e.target.value;
      onChange(next);

      if (!showMentions || !mentionOptions) {
        if (suggestion.open) {
          setSuggestion((s) => ({ ...s, open: false }));
        }
        return;
      }

      const cursor = e.target.selectionStart ?? next.length;
      const detected = detectTrigger(next, cursor);

      if (!detected) {
        if (suggestion.open) {
          setSuggestion((s) => ({ ...s, open: false }));
        }
        return;
      }

      const items = buildItems(detected.trigger, detected.query);

      if (items.length === 0) {
        if (suggestion.open) {
          setSuggestion((s) => ({ ...s, open: false }));
        }
        return;
      }

      setSuggestion({
        open: true,
        trigger: detected.trigger,
        startPos: detected.startPos,
        query: detected.query,
        items,
        activeIndex: 0,
      });
    },
    [onChange, showMentions, mentionOptions, buildItems, suggestion.open],
  );

  const selectSuggestion = useCallback(
    (item) => {
      const el = inputRef.current;
      const text = value;
      const { startPos, query } = suggestion;

      if (startPos < 0) return;

      const before = text.slice(0, startPos);
      const after = text.slice(startPos + 1 + query.length);
      const mention = `${mentionSyntaxFor(item)} `;
      const newValue = before + mention + after;

      onChange(newValue);
      setSuggestion((s) => ({ ...s, open: false }));

      requestAnimationFrame(() => {
        if (!inputRef.current) return;

        inputRef.current.focus();

        const newCursor = (before + mention).length;
        inputRef.current.setSelectionRange(newCursor, newCursor);
      });
    },
    [value, onChange, suggestion],
  );

  const handleKeyDown = useCallback(
    (e) => {
      if (!suggestion.open) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();

        setSuggestion((s) => ({
          ...s,
          activeIndex: (s.activeIndex + 1) % s.items.length,
        }));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();

        setSuggestion((s) => ({
          ...s,
          activeIndex: (s.activeIndex - 1 + s.items.length) % s.items.length,
        }));
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();

        const item = suggestion.items[suggestion.activeIndex];
        if (item) selectSuggestion(item);
      } else if (e.key === 'Escape') {
        setSuggestion((s) => ({ ...s, open: false }));
      }
    },
    [suggestion, selectSuggestion],
  );

  const insertVariable = useCallback(
    (varName) => {
      const el = inputRef.current;
      const start = el?.selectionStart ?? value.length;
      const end = el?.selectionEnd ?? value.length;
      const snippet = `{${varName}}`;

      const newValue =
        value.slice(0, start) + snippet + value.slice(end);

      onChange(newValue);
      setShowVarPanel(false);

      requestAnimationFrame(() => {
        if (!inputRef.current) return;

        inputRef.current.focus();

        const pos = start + snippet.length;
        inputRef.current.setSelectionRange(pos, pos);
      });
    },
    [value, onChange],
  );

  const groupedVariables = useMemo(
    () => groupVariables(variableOptions),
    [variableOptions],
  );

  const InputTag = multiline ? 'textarea' : 'input';

  const inputClass = [
    'w-full rounded-xl border bg-[#091525]/85 px-3.5 py-3',
    'text-sm leading-relaxed text-slate-100',
    'placeholder:text-slate-600',
    'transition-all duration-200',
    'focus:border-blue-400/60 focus:outline-none',
    'focus:ring-2 focus:ring-blue-500/20',
    'focus:shadow-[0_0_22px_rgba(59,130,246,0.10)]',
    'disabled:cursor-not-allowed disabled:opacity-50',
    'motion-reduce:transition-none',
    overLimit
      ? 'border-red-400/60 focus:border-red-400 focus:ring-red-500/20'
      : 'border-white/[0.10] hover:border-white/[0.18]',
    multiline ? 'resize-y font-sans' : '',
  ].join(' ');

  return (
    <div className="space-y-2.5">

      {/* Label and toolbar */}
      {(label || showVariables || effectiveMax != null) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {label && (
              <>
                <span className="h-4 w-1 rounded-full bg-gradient-to-b from-blue-400 to-cyan-400" />
                <label
                  htmlFor={id}
                  className="text-sm font-semibold text-slate-200"
                >
                  {label}
                </label>
              </>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            {effectiveMax != null && (
              <span
                className={[
                  'rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold',
                  overLimit
                    ? 'border-red-400/20 bg-red-500/10 text-red-300'
                    : nearLimit
                      ? 'border-amber-400/20 bg-amber-500/10 text-amber-300'
                      : 'border-white/[0.07] bg-white/[0.03] text-slate-500',
                ].join(' ')}
              >
                {value.length.toLocaleString()}/{effectiveMax.toLocaleString()}
              </span>
            )}

            {showVariables && variableOptions.length > 0 && (
              <div className="relative" ref={popoverRef}>
                <button
                  type="button"
                  onClick={() => setShowVarPanel((s) => !s)}
                  disabled={disabled}
                  title="Insert variable"
                  aria-expanded={showVarPanel}
                  className={[
                    'flex items-center gap-2 rounded-lg border px-2.5 py-1.5',
                    'border-blue-400/20 bg-blue-500/[0.08]',
                    'font-mono text-xs font-semibold text-cyan-300',
                    'transition-all duration-200',
                    'hover:border-cyan-400/40 hover:bg-blue-500/[0.14]',
                    'focus:outline-none focus:ring-2 focus:ring-cyan-400/30',
                    'disabled:cursor-not-allowed disabled:opacity-40',
                  ].join(' ')}
                >
                  <span className="text-sm">{'{ }'}</span>
                  <span>Variables</span>
                  <span className="text-[9px] text-cyan-400/70">
                    {showVarPanel ? '▲' : '▼'}
                  </span>
                </button>

                {showVarPanel && (
                  <div className="absolute right-0 z-50 mt-2 max-h-80 w-[min(19rem,calc(100vw-2.5rem))] overflow-y-auto rounded-2xl border border-white/[0.10] bg-[#0d1a2d]/[0.98] p-3 shadow-[0_20px_60px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
                    <div className="mb-3 flex items-center justify-between border-b border-white/[0.07] pb-2">
                      <div>
                        <p className="text-xs font-bold text-slate-100">
                          Insert variable
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-500">
                          Choose a variable to insert
                        </p>
                      </div>

                      <span className="rounded-md bg-blue-500/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                        Dynamic
                      </span>
                    </div>

                    {groupedVariables.length === 0 ? (
                      <p className="rounded-lg bg-white/[0.03] p-3 text-xs text-slate-500">
                        No variables available.
                      </p>
                    ) : (
                      groupedVariables.map(([category, vars]) => (
                        <div key={category} className="mb-3 last:mb-0">
                          <p className="mb-2 px-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                            {category}
                          </p>

                          <div className="flex flex-wrap gap-1.5">
                            {vars.map((v) => (
                              <button
                                key={v.name}
                                type="button"
                                onClick={() => insertVariable(v.name)}
                                disabled={disabled}
                                className={[
                                  'rounded-lg border border-white/[0.07]',
                                  'bg-white/[0.035] px-2 py-1.5',
                                  'font-mono text-[10px] text-cyan-200',
                                  'transition-all duration-150',
                                  'hover:border-blue-400/30 hover:bg-blue-500/10',
                                  'hover:text-cyan-100',
                                  'disabled:opacity-40',
                                ].join(' ')}
                              >
                                {`{${v.name}}`}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Input surface */}
      <div className="relative">
        <div className="pointer-events-none absolute -inset-px rounded-xl bg-gradient-to-r from-blue-500/0 via-cyan-400/[0.06] to-blue-500/0 opacity-0 blur-md transition-opacity duration-200 focus-within:opacity-100" />

        <InputTag
          id={id}
          ref={inputRef}
          type={multiline ? undefined : 'text'}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          rows={multiline ? rows : undefined}
          className={inputClass}
        />

        {/* Mention suggestions */}
        {suggestion.open && suggestion.items.length > 0 && (
          <div className="absolute left-0 top-full z-40 mt-2 w-full max-w-xs overflow-hidden rounded-2xl border border-white/[0.10] bg-[#0d1a2d]/[0.98] shadow-[0_18px_50px_rgba(0,0,0,0.5)] backdrop-blur-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.13em] text-slate-400">
                Suggestions
              </span>

              <span className="text-[9px] text-slate-600">
                ↑ ↓ Navigate · Enter Select
              </span>
            </div>

            <div className="max-h-64 overflow-y-auto p-1.5">
              {suggestion.items.map((item, i) => {
                const active = i === suggestion.activeIndex;

                return (
                  <button
                    key={`${item.type}-${item.id}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectSuggestion(item)}
                    className={[
                      'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5',
                      'text-left transition-colors duration-150',
                      active
                        ? 'border border-blue-400/20 bg-blue-500/[0.13] text-white'
                        : 'border border-transparent text-slate-300 hover:bg-white/[0.05]',
                    ].join(' ')}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={[
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold',
                          item.type === 'user'
                            ? 'bg-blue-500/15 text-blue-300'
                            : item.type === 'role'
                              ? 'bg-purple-500/15 text-purple-300'
                              : 'bg-cyan-500/15 text-cyan-300',
                        ].join(' ')}
                      >
                        {item.type === 'user'
                          ? 'U'
                          : item.type === 'role'
                            ? 'R'
                            : '#'}
                      </span>

                      <span className="truncate text-xs font-medium">
                        {item.name}
                      </span>
                    </span>

                    <span className="shrink-0 rounded-md bg-white/[0.05] px-1.5 py-1 text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                      {item.type}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Character limit feedback */}
      {overLimit && (
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-red-300">
          <span>⚠</span>
          This message exceeds the maximum length by{' '}
          {value.length - effectiveMax} characters.
        </p>
      )}

      {/* Help text */}
      {help && (
        <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
          <span className="mt-0.5 text-cyan-400">ⓘ</span>
          <span>{help}</span>
        </p>
      )}
    </div>
  );
}
