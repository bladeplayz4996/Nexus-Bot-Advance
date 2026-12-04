
/**
 * Nexus — field_renderer_ui.jsx
 *
 * Renders a single field from a feature schema. Used by FeatureForm and
 * ListEditor for nested item fields.
 */

import { useMemo, useState } from 'react';
import { TextInput, TextArea, Select, Toggle } from './form_field_ui.jsx';
import ColorPicker from './color_picker_ui.jsx';
import MessagePayloadField from './message_payload_field_ui.jsx';
import ListEditor from './list_editor_ui.jsx';
import { getAvailableVariables } from '../../../bot/global_addons/variable_parser.js';

function splitPath(path) {
  return path.split('.');
}

function readPath(obj, path) {
  return splitPath(path).reduce((acc, key) => (acc == null ? acc : acc[key]), obj);
}

function writePath(obj, path, value) {
  const keys = splitPath(path);
  const out = { ...obj };
  let cursor = out;
  for (let i = 0; i < keys.length - 1; i++) {
    cursor[keys[i]] = { ...(cursor[keys[i]] ?? {}) };
    cursor = cursor[keys[i]];
  }
  cursor[keys[keys.length - 1]] = value;
  return out;
}

const DURATION_UNITS = [
  { value: 'ms', label: 'ms', ms: 1 },
  { value: 's', label: 'sec', ms: 1000 },
  { value: 'm', label: 'min', ms: 60_000 },
  { value: 'h', label: 'hr', ms: 3_600_000 },
  { value: 'd', label: 'day', ms: 86_400_000 },
];

function pickUnit(totalMs) {
  for (const u of [...DURATION_UNITS].reverse()) {
    if (totalMs >= u.ms && totalMs % u.ms === 0) return u;
  }
  return DURATION_UNITS[0];
}

// ────────────────────────────────────────────────────────────
// Duration field
// ────────────────────────────────────────────────────────────

function DurationField({ label, description, value, onChange, disabled }) {
  const total = Number(value) || 0;
  const unit = useMemo(() => pickUnit(total), [total]);
  const displayValue = Math.round(total / unit.ms);

  const changeUnit = (newUnitValue) => {
    const newUnit = DURATION_UNITS.find((u) => u.value === newUnitValue);
    onChange(displayValue * newUnit.ms);
  };

  const changeValue = (newValue) => {
    const n = Number(newValue) || 0;
    onChange(n * unit.ms);
  };

  return (
    <div className="space-y-2">
      {label && (
        <span className="block text-sm font-semibold text-slate-200">
          {label}
        </span>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="min-w-0 flex-1">
          <TextInput
            type="number"
            value={displayValue}
            onChange={(e) => changeValue(e.target.value)}
            disabled={disabled}
            min={0}
          />
        </div>

        <select
          value={unit.value}
          onChange={(e) => changeUnit(e.target.value)}
          disabled={disabled}
          className="min-w-24 rounded-xl border border-white/[0.09] bg-[#0a1728] px-3 py-2 text-sm font-medium text-slate-200 outline-none transition-all duration-200 hover:border-blue-400/30 focus:border-blue-400/50 focus:ring-2 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {DURATION_UNITS.map((u) => (
            <option key={u.value} value={u.value}>
              {u.label}
            </option>
          ))}
        </select>
      </div>

      {description && (
        <p className="text-xs leading-relaxed text-slate-500">
          {description}
        </p>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Role ID list field
// ────────────────────────────────────────────────────────────

function RoleIdListField({ field, value, onChange, disabled }) {
  const [input, setInput] = useState('');

  const add = () => {
    const trimmed = input.trim();
    if (!/^\d{17,20}$/.test(trimmed)) return;
    if (value.includes(trimmed)) return;
    onChange([...value, trimmed]);
    setInput('');
  };

  return (
    <div className="space-y-3">
      <div>
        <span className="block text-sm font-semibold text-slate-200">
          {field.label}
        </span>
        {field.description && (
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            {field.description}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-white/[0.07] bg-[#091525]/70 p-3">
        {value.length === 0 ? (
          <div className="flex items-center gap-2 py-1 text-xs italic text-slate-500">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/[0.04] not-italic">
              +
            </span>
            No roles selected yet.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {value.map((id) => (
              <span
                key={id}
                className="inline-flex max-w-full items-center gap-2 rounded-lg border border-blue-400/20 bg-blue-500/[0.09] px-2.5 py-1.5 font-mono text-[11px] text-blue-200 transition-colors hover:border-blue-400/40"
              >
                <span className="break-all">{id}</span>
                <button
                  type="button"
                  onClick={() => onChange(value.filter((v) => v !== id))}
                  disabled={disabled}
                  aria-label={`Remove role ${id}`}
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-red-500/15 hover:text-red-300 disabled:opacity-40"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter Discord role ID"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          disabled={disabled}
          className="min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-[#091525] px-3 py-2.5 font-mono text-xs text-slate-200 outline-none transition-all duration-200 placeholder:font-sans placeholder:text-slate-600 hover:border-blue-400/20 focus:border-blue-400/50 focus:ring-2 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:opacity-50"
        />

        <button
          type="button"
          onClick={add}
          disabled={disabled || !/^\d{17,20}$/.test(input.trim())}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-blue-400/25 bg-gradient-to-r from-blue-600/20 to-cyan-500/10 px-4 py-2.5 text-xs font-bold text-cyan-200 transition-all duration-200 hover:border-cyan-400/40 hover:from-blue-600/30 hover:to-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
        >
          <span className="text-base">+</span>
          Add role
        </button>
      </div>

      <p className="text-[10px] text-slate-600">
        Discord role IDs contain 17–20 digits.
      </p>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Main field renderer
// ────────────────────────────────────────────────────────────

export default function FieldRenderer({
  field,
  value,
  onChange,
  featureKey,
  parentConfig = null,
  disabled = false,
}) {
  const path = field.name;
  const fullValue = parentConfig ? readPath(parentConfig, path) : value;

  const commit = (v) => {
    if (parentConfig && typeof onChange === 'function') {
      onChange(writePath(parentConfig, path, v));
    } else {
      onChange(v);
    }
  };

  const variableOptions = useMemo(() => {
    if (field.type !== 'messagePayload') return [];
    try {
      return getAvailableVariables(featureKey).map((name) => ({ name }));
    } catch {
      return [];
    }
  }, [field.type, featureKey]);

  const renderedField = (() => {
    switch (field.type) {
      case 'text':
        return (
          <TextInput
            label={field.label}
            value={fullValue ?? field.default ?? ''}
            onChange={(e) => commit(e.target.value)}
            placeholder={field.placeholder ?? ''}
            help={field.description}
            disabled={disabled}
          />
        );

      case 'textarea':
        return (
          <TextArea
            label={field.label}
            value={fullValue ?? field.default ?? ''}
            onChange={(e) => commit(e.target.value)}
            rows={5}
            maxLength={4000}
            help={field.description}
            disabled={disabled}
          />
        );

      case 'number':
        return (
          <TextInput
            label={field.label}
            type="number"
            value={fullValue ?? field.default ?? 0}
            onChange={(e) => {
              const n = Number(e.target.value);
              commit(Number.isFinite(n) ? n : 0);
            }}
            min={field.min}
            max={field.max}
            step={field.step ?? (Number.isInteger(field.default) ? 1 : 'any')}
            help={field.description}
            disabled={disabled}
          />
        );

      case 'boolean':
        return (
          <Toggle
            label={field.label}
            description={field.description}
            checked={!!(fullValue ?? field.default ?? false)}
            onChange={(v) => commit(v)}
            disabled={disabled}
          />
        );

      case 'select':
        return (
          <Select
            label={field.label}
            value={fullValue ?? field.default ?? field.options?.[0]?.value}
            onChange={(v) => commit(v)}
            options={field.options ?? []}
            help={field.description}
            disabled={disabled}
          />
        );

      case 'channel':
        return (
          <TextInput
            label={field.label}
            value={fullValue ?? ''}
            onChange={(e) => commit(e.target.value.trim() || null)}
            placeholder="Channel ID (17-20 digits)"
            help={field.description}
            disabled={disabled}
          />
        );

      case 'role':
        return (
          <TextInput
            label={field.label}
            value={fullValue ?? ''}
            onChange={(e) => commit(e.target.value.trim() || null)}
            placeholder="Role ID (17-20 digits)"
            help={field.description}
            disabled={disabled}
          />
        );

      case 'roles':
        return (
          <RoleIdListField
            field={field}
            value={Array.isArray(fullValue) ? fullValue : []}
            onChange={commit}
            disabled={disabled}
          />
        );

      case 'color':
        return (
          <ColorPicker
            label={field.label}
            value={fullValue ?? null}
            onChange={commit}
            help={field.description}
            disabled={disabled}
          />
        );

      case 'emoji':
        return (
          <TextInput
            label={field.label}
            value={fullValue ?? field.default ?? ''}
            onChange={(e) => commit(e.target.value)}
            placeholder="⭐"
            maxLength={20}
            help={field.description}
            disabled={disabled}
          />
        );

      case 'messagePayload':
        return (
          <MessagePayloadField
            label={field.label}
            description={field.description}
            value={fullValue}
            onChange={commit}
            featureKey={featureKey}
            disabled={disabled}
          />
        );

      case 'duration':
        return (
          <DurationField
            label={field.label}
            description={field.description}
            value={fullValue ?? field.default ?? 0}
            onChange={commit}
            disabled={disabled}
          />
        );

      case 'list':
        return (
          <ListEditor
            label={field.label}
            description={field.description}
            value={Array.isArray(fullValue) ? fullValue : []}
            onChange={commit}
            itemSchema={field.itemSchema ?? []}
            featureKey={featureKey}
            disabled={disabled}
          />
        );

      default:
        return (
          <div className="rounded-xl border border-red-400/15 bg-red-500/[0.05] px-3 py-3">
            <p className="text-xs font-medium text-red-300">
              Unknown field type: {field.type}
            </p>
          </div>
        );
    }
  })();

  return (
    <div className="relative rounded-xl border border-white/[0.045] bg-gradient-to-br from-white/[0.018] to-transparent p-3 transition-all duration-200 hover:border-blue-400/[0.12] hover:from-blue-500/[0.025] sm:p-4 motion-reduce:transition-none">
      {renderedField}
    </div>
  );
}

// Preserve the existing variable lookup preparation.
void 0;
