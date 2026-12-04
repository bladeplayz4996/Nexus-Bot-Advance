
/**
 * Nexus — form_field_ui.jsx
 *
 * Reusable premium form primitives for the Nexus dashboard.
 */

import { forwardRef, useId } from 'react';

// ────────────────────────────────────────────────────────────
// Shared label
// ────────────────────────────────────────────────────────────

function Label({ htmlFor, children, hint }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <label
        htmlFor={htmlFor}
        className="text-sm font-semibold text-slate-200"
      >
        {children}
      </label>

      {hint && (
        <span className="text-[11px] font-medium text-slate-500">
          {hint}
        </span>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Shared input styles
// ────────────────────────────────────────────────────────────

const inputBase = [
  'w-full rounded-xl border bg-[#091525] px-3.5 py-2.5',
  'text-sm text-slate-100 placeholder:text-slate-600',
  'outline-none transition-all duration-200',
  'hover:border-blue-400/25',
  'focus:border-blue-400/50 focus:ring-2 focus:ring-blue-500/10',
  'disabled:cursor-not-allowed disabled:opacity-50',
  'motion-reduce:transition-none',
].join(' ');

function inputBorder(error) {
  return error
    ? 'border-red-400/40 focus:border-red-400/60 focus:ring-red-500/10'
    : 'border-white/[0.09]';
}

// ────────────────────────────────────────────────────────────
// Text input
// ────────────────────────────────────────────────────────────

export const TextInput = forwardRef(function TextInput(
  { label, hint, error, help, className = '', ...rest },
  ref,
) {
  const id = useId();

  return (
    <div className="space-y-2">
      {label && (
        <Label htmlFor={id} hint={hint}>
          {label}
        </Label>
      )}

      <input
        ref={ref}
        id={id}
        aria-invalid={!!error}
        className={[
          inputBase,
          inputBorder(error),
          className,
        ].join(' ')}
        {...rest}
      />

      {help && !error && (
        <p className="text-xs leading-relaxed text-slate-500">
          {help}
        </p>
      )}

      {error && (
        <p className="flex items-center gap-1.5 text-xs text-red-300">
          <span>⚠</span>
          {error}
        </p>
      )}
    </div>
  );
});

// ────────────────────────────────────────────────────────────
// Text area
// ────────────────────────────────────────────────────────────

export const TextArea = forwardRef(function TextArea(
  {
    label,
    hint,
    error,
    help,
    rows = 4,
    maxLength,
    value = '',
    className = '',
    ...rest
  },
  ref,
) {
  const id = useId();

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        {label ? (
          <Label htmlFor={id} hint={hint}>
            {label}
          </Label>
        ) : (
          <span />
        )}

        {maxLength != null && (
          <span
            className={`shrink-0 rounded-md border px-2 py-1 font-mono text-[10px] ${
              value.length > maxLength
                ? 'border-red-400/20 bg-red-500/[0.07] text-red-300'
                : 'border-white/[0.06] bg-white/[0.025] text-slate-500'
            }`}
          >
            {value.length}/{maxLength}
          </span>
        )}
      </div>

      <textarea
        ref={ref}
        id={id}
        rows={rows}
        value={value}
        maxLength={maxLength}
        aria-invalid={!!error}
        className={[
          inputBase,
          'min-h-[100px] resize-y leading-relaxed',
          inputBorder(error),
          className,
        ].join(' ')}
        {...rest}
      />

      {help && !error && (
        <p className="text-xs leading-relaxed text-slate-500">
          {help}
        </p>
      )}

      {error && (
        <p className="flex items-center gap-1.5 text-xs text-red-300">
          <span>⚠</span>
          {error}
        </p>
      )}
    </div>
  );
});

// ────────────────────────────────────────────────────────────
// Select
// ────────────────────────────────────────────────────────────

export function Select({
  label,
  hint,
  error,
  help,
  value,
  onChange,
  options = [],
  disabled = false,
  className = '',
}) {
  const id = useId();

  return (
    <div className="space-y-2">
      {label && (
        <Label htmlFor={id} hint={hint}>
          {label}
        </Label>
      )}

      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          aria-invalid={!!error}
          className={[
            inputBase,
            inputBorder(error),
            'appearance-none cursor-pointer pr-10',
            className,
          ].join(' ')}
        >
          {options.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              className="bg-[#101c30] text-slate-100"
            >
              {opt.label}
            </option>
          ))}
        </select>

        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-cyan-400">
          ⌄
        </span>
      </div>

      {help && !error && (
        <p className="text-xs leading-relaxed text-slate-500">
          {help}
        </p>
      )}

      {error && (
        <p className="flex items-center gap-1.5 text-xs text-red-300">
          <span>⚠</span>
          {error}
        </p>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Toggle
// ────────────────────────────────────────────────────────────

export function Toggle({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}) {
  const id = useId();

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className={`cursor-pointer text-sm font-semibold ${
            disabled ? 'text-slate-500' : 'text-slate-200'
          }`}
        >
          {label}
        </label>

        {description && (
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-500">
            {description}
          </p>
        )}
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={!!checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={[
          'group relative inline-flex h-7 w-12 shrink-0 items-center rounded-full',
          'border transition-all duration-200',
          'focus:outline-none focus:ring-2 focus:ring-blue-400/40 focus:ring-offset-2 focus:ring-offset-[#101c30]',
          'motion-reduce:transition-none',
          checked
            ? 'border-cyan-400/30 bg-gradient-to-r from-blue-600 to-cyan-500 shadow-[0_0_14px_rgba(34,211,238,0.15)]'
            : 'border-white/[0.10] bg-slate-700/80 hover:bg-slate-600/80',
          disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer',
        ].join(' ')}
      >
        <span
          className={[
            'absolute left-0.5 inline-block h-5 w-5 rounded-full bg-white shadow-md',
            'transition-transform duration-200 motion-reduce:transition-none',
            checked ? 'translate-x-5' : 'translate-x-0',
          ].join(' ')}
        />
      </button>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Slider
// ────────────────────────────────────────────────────────────

export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  format = (v) => v,
}) {
  const percentage = max === min
    ? 0
    : Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-slate-200">
          {label}
        </span>

        <span className="rounded-lg border border-blue-400/20 bg-blue-500/[0.08] px-2.5 py-1 font-mono text-xs font-semibold text-cyan-300">
          {format(value)}
        </span>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          background: `linear-gradient(to right, #3b82f6 0%, #22d3ee ${percentage}%, rgba(100,116,139,0.25) ${percentage}%, rgba(100,116,139,0.25) 100%)`,
        }}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full accent-cyan-400 outline-none"
      />

      <div className="flex justify-between text-[10px] font-medium text-slate-600">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}
