
/**
 * Nexus — color_picker_ui.jsx
 *
 * Reusable HEX color picker: text input + swatches + native picker.
 * Value is a hex string ('#RRGGBB') or null (= "no color").
 */

import { useId, useMemo } from 'react';

const PRESETS = [
  '#5865F2',
  '#8B5CF6',
  '#3B82F6',
  '#22C55E',
  '#EAB308',
  '#EF4444',
  '#EC4899',
  '#06B6D4',
  '#F97316',
  '#6B7280',
];

export default function ColorPicker({
  label = 'Color',
  value,
  onChange,
  disabled = false,
  allowNone = true,
  help = null,
}) {
  const id = useId();

  const safeValue =
    typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
      ? value
      : null;

  const swatchColor = useMemo(
    () => safeValue ?? '#2b2d31',
    [safeValue],
  );

  function setHex(next) {
    if (!next) return;

    const normalized = next.startsWith('#')
      ? next.toUpperCase()
      : `#${next.toUpperCase()}`;

    if (/^#[0-9A-F]{6}$/.test(normalized)) {
      onChange(normalized);
    }
  }

  return (
    <div
      className={[
        'relative overflow-hidden rounded-2xl border border-white/[0.08]',
        'bg-[radial-gradient(ellipse_at_top_left,rgba(37,99,235,0.12),transparent_55%),linear-gradient(145deg,#111c2d,#0b1422)]',
        'p-4 shadow-lg shadow-black/10 transition-all duration-300',
        'hover:border-blue-400/20',
        disabled ? 'opacity-60' : '',
      ].join(' ')}
    >
      <div className="pointer-events-none absolute right-0 top-0 h-28 w-28 rounded-full bg-cyan-500/[0.05] blur-3xl" />

      <div className="relative space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <label
              htmlFor={`${id}-hex`}
              className="text-sm font-semibold text-white"
            >
              {label}
            </label>
            <p className="mt-1 text-xs text-slate-400">
              Choose a custom color
            </p>
          </div>

          {allowNone && safeValue && (
            <button
              type="button"
              onClick={() => onChange(null)}
              disabled={disabled}
              className="rounded-lg border border-red-400/15 bg-red-500/[0.07] px-3 py-1.5 text-xs font-medium text-red-300 transition-colors hover:border-red-400/30 hover:bg-red-500/15 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Clear color
            </button>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-3">
            <label
              htmlFor={`${id}-native`}
              className={[
                'relative h-12 w-14 shrink-0 cursor-pointer overflow-hidden rounded-xl',
                'border border-white/20 shadow-lg transition-transform duration-200',
                'hover:scale-105',
                disabled ? 'cursor-not-allowed' : '',
              ].join(' ')}
              style={{ backgroundColor: swatchColor }}
              title="Open color picker"
            >
              <span className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-white/10" />
              <input
                id={`${id}-native`}
                type="color"
                value={safeValue ?? '#5865F2'}
                disabled={disabled}
                onChange={(e) => setHex(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
              />
            </label>

            <div className="min-w-0 flex-1">
              <label
                htmlFor={`${id}-hex`}
                className="mb-1 block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500"
              >
                HEX value
              </label>

              <input
                id={`${id}-hex`}
                type="text"
                value={safeValue ?? ''}
                placeholder="#5865F2"
                disabled={disabled}
                maxLength={7}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  const raw = e.target.value.trim();

                  if (raw === '') {
                    if (allowNone) onChange(null);
                    return;
                  }

                  setHex(raw);
                }}
                className={[
                  'w-full rounded-xl border border-white/10',
                  'bg-[#080f1c]/80 px-3 py-2.5',
                  'font-mono text-sm font-semibold uppercase text-slate-100',
                  'placeholder:text-slate-600',
                  'transition-all duration-200',
                  'focus:border-blue-400/50 focus:outline-none focus:ring-2 focus:ring-blue-500/20',
                  'disabled:cursor-not-allowed disabled:opacity-50',
                ].join(' ')}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2">
            <span
              className="h-5 w-5 shrink-0 rounded-full border border-white/20 shadow-inner"
              style={{ backgroundColor: swatchColor }}
            />
            <span className="text-xs font-medium text-slate-400">
              {safeValue ?? 'No color'}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Preset colors
            </p>
            <span className="text-[10px] text-slate-600">
              {PRESETS.length} colors
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
            {PRESETS.map((hex) => {
              const selected = safeValue?.toUpperCase() === hex;

              return (
                <button
                  key={hex}
                  type="button"
                  title={hex}
                  aria-label={`Select color ${hex}`}
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => setHex(hex)}
                  className={[
                    'group/swatch relative flex aspect-square items-center justify-center rounded-xl',
                    'border transition-all duration-200',
                    'hover:-translate-y-0.5 hover:scale-105',
                    selected
                      ? 'border-white/70 bg-white/10 shadow-lg shadow-blue-500/10'
                      : 'border-white/[0.07] bg-white/[0.025] hover:border-white/25',
                    'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:scale-100',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'h-5 w-5 rounded-full border border-white/20 shadow-md transition-transform',
                      selected ? 'scale-110 ring-2 ring-white/50 ring-offset-2 ring-offset-[#101827]' : '',
                    ].join(' ')}
                    style={{ backgroundColor: hex }}
                  />

                  {selected && (
                    <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.8)]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {help && (
          <div className="flex items-start gap-2 border-t border-white/[0.07] pt-3">
            <span className="mt-0.5 text-cyan-400">ⓘ</span>
            <p className="text-xs leading-relaxed text-slate-400">
              {help}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
