/**
 * Nexus — field_renderer_ui.jsx
 *
 * Renders a single field from a feature schema. Uses ChannelPicker and
 * RolePicker for channel/role types so dashboard fields always reflect the
 * live guild's channels and roles.
 */

import { useMemo, useState } from 'react';
import { TextInput, TextArea, Select, Toggle } from './form_field_ui.jsx';
import ColorPicker from './color_picker_ui.jsx';
import MessagePayloadField from './message_payload_field_ui.jsx';
import ListEditor from './list_editor_ui.jsx';
import ChannelPicker from './channel_picker_ui.jsx';
import RolePicker from './role_picker_ui.jsx';
import { getAvailableVariables } from '../../../bot/global_addons/variable_parser.js';

function splitPath(path) { return path.split('.'); }
function readPath(obj, path) { return splitPath(path).reduce((acc, k) => (acc == null ? acc : acc[k]), obj); }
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

function DurationField({ label, description, value, onChange, disabled }) {
  const total = Number(value) || 0;
  const unit = useMemo(() => pickUnit(total), [total]);
  const displayValue = Math.round(total / unit.ms);

  return (
    <div className="space-y-1.5">
      {label && <span className="text-sm font-medium text-surface-200">{label}</span>}
      <div className="flex gap-2">
        <TextInput
          type="number"
          value={displayValue}
          onChange={(e) => onChange((Number(e.target.value) || 0) * unit.ms)}
          disabled={disabled}
          min={0}
        />
        <select
          value={unit.value}
          onChange={(e) => {
            const newUnit = DURATION_UNITS.find((u) => u.value === e.target.value);
            onChange(displayValue * newUnit.ms);
          }}
          disabled={disabled}
          className="rounded-md border border-surface-400 bg-surface-100 px-2 py-2 text-sm text-surface-50 focus:outline-none focus:ring-2 focus:ring-nexus-500"
        >
          {DURATION_UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
        </select>
      </div>
      {description && <p className="text-xs text-surface-300">{description}</p>}
    </div>
  );
}

export default function FieldRenderer({ field, value, onChange, featureKey, parentConfig = null, disabled = false }) {
  const path = field.name;
  const fullValue = parentConfig ? readPath(parentConfig, path) : value;
  const commit = (v) => {
    if (parentConfig) onChange(writePath(parentConfig, path, v));
    else onChange(v);
  };

  switch (field.type) {
    case 'text':
      return <TextInput label={field.label} value={fullValue ?? field.default ?? ''} onChange={(e) => commit(e.target.value)} placeholder={field.placeholder ?? ''} help={field.description} disabled={disabled} />;
    case 'textarea':
      return <TextArea label={field.label} value={fullValue ?? field.default ?? ''} onChange={(e) => commit(e.target.value)} rows={5} maxLength={4000} help={field.description} disabled={disabled} />;
    case 'number':
      return <TextInput label={field.label} type="number" value={fullValue ?? field.default ?? 0} onChange={(e) => { const n = Number(e.target.value); commit(Number.isFinite(n) ? n : 0); }} min={field.min} max={field.max} step={field.step ?? (Number.isInteger(field.default) ? 1 : 'any')} help={field.description} disabled={disabled} />;
    case 'boolean':
      return <Toggle label={field.label} description={field.description} checked={!!(fullValue ?? field.default ?? false)} onChange={commit} disabled={disabled} />;
    case 'select':
      return <Select label={field.label} value={fullValue ?? field.default ?? field.options?.[0]?.value} onChange={commit} options={field.options ?? []} help={field.description} disabled={disabled} />;
    case 'channel':
      return <ChannelPicker label={field.label} value={fullValue} onChange={commit} channelTypes={field.channelTypes ?? null} help={field.description} disabled={disabled} />;
    case 'role':
      return <RolePicker label={field.label} value={fullValue} onChange={commit} help={field.description} disabled={disabled} />;
    case 'roles':
      return <RolePicker label={field.label} multiple value={fullValue ?? []} onChange={commit} help={field.description} disabled={disabled} />;
    case 'color':
      return <ColorPicker label={field.label} value={fullValue ?? null} onChange={commit} help={field.description} disabled={disabled} />;
    case 'emoji':
      return <TextInput label={field.label} value={fullValue ?? field.default ?? ''} onChange={(e) => commit(e.target.value)} placeholder="⭐" maxLength={20} help={field.description} disabled={disabled} />;
    case 'messagePayload':
      return <MessagePayloadField label={field.label} description={field.description} value={fullValue} onChange={commit} featureKey={featureKey} disabled={disabled} />;
    case 'duration':
      return <DurationField label={field.label} description={field.description} value={fullValue ?? field.default ?? 0} onChange={commit} disabled={disabled} />;
    case 'list':
      return <ListEditor label={field.label} description={field.description} value={Array.isArray(fullValue) ? fullValue : []} onChange={commit} itemSchema={field.itemSchema ?? []} featureKey={featureKey} disabled={disabled} />;
    default:
      return <p className="text-xs text-red-400">Unknown field type: {field.type}</p>;
  }
}