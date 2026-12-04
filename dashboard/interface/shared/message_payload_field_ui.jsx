
/**
 * Nexus — message_payload_field_ui.jsx
 *
 * Premium expandable message payload editor.
 */

import { useMemo, useState } from 'react';
import EmbedBuilder from './embed_builder_ui.jsx';
import Button from './button_ui.jsx';
import { buildEmptyPayload } from '../../../bot/global_addons/embed_renderer.js';
import { getAvailableVariables } from '../../../bot/global_addons/variable_parser.js';

function summarize(payload) {
  if (!payload) return '';
  if (payload.content) return payload.content;

  const e = payload.embeds?.[0];
  if (!e) return '';

  return e.title || e.description || e.author?.name || '';
}

export default function MessagePayloadField({
  label,
  description,
  value,
  onChange,
  featureKey,
  disabled = false,
}) {
  const [expanded, setExpanded] = useState(false);

  const variableOptions = useMemo(() => {
    try {
      return getAvailableVariables(featureKey).map((name) => ({ name }));
    } catch {
      return [];
    }
  }, [featureKey]);

  const payload = value ?? buildEmptyPayload();
  const preview = summarize(payload);
  const hasPayload = preview.trim().length > 0;

  if (expanded) {
    return (
      <div className="relative isolate space-y-4 overflow-hidden rounded-2xl border border-blue-400/25 bg-gradient-to-br from-[#14243a] via-[#101d31] to-[#0a1627] p-4 shadow-[0_15px_45px_rgba(0,0,0,0.22)] sm:p-5">

        {/* Ambient glow */}
        <div className="pointer-events-none absolute -right-20 -top-24 -z-10 h-64 w-64 rounded-full bg-blue-500/[0.10] blur-[90px]" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 -z-10 h-52 w-52 rounded-full bg-cyan-400/[0.07] blur-[80px]" />

        {/* Editor header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="h-5 w-1 rounded-full bg-gradient-to-b from-blue-400 to-cyan-400" />

              <h3 className="text-sm font-bold text-white">
                {label}
              </h3>

              <span className="rounded-md border border-blue-400/20 bg-blue-500/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                Message Studio
              </span>
            </div>

            <p className="mt-1.5 text-xs text-slate-400">
              Compose and customize your Discord message
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setExpanded(false)}
          >
            <span className="mr-1.5">✓</span>
            Done editing
          </Button>
        </div>

        {description && (
          <p className="rounded-lg border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-xs leading-relaxed text-slate-400">
            {description}
          </p>
        )}

        {/* Embed builder */}
        <div className="rounded-xl border border-white/[0.07] bg-[#081525]/65 p-2 sm:p-3">
          <EmbedBuilder
            value={payload}
            onChange={(next) => onChange(next)}
            variableOptions={variableOptions}
            scope={featureKey}
            disabled={disabled}
            showPreview
          />
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-600">
            Nexus • Message Studio
          </span>

          <span className="flex items-center gap-1.5 text-[10px] font-medium text-cyan-400/80">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
            Editor active
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative isolate overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-br from-[#14243a] via-[#101c30] to-[#0b1728] p-4 shadow-[0_10px_30px_rgba(0,0,0,0.14)] transition-all duration-200 hover:border-blue-400/20 sm:p-5">

      {/* Ambient glow */}
      <div className="pointer-events-none absolute -right-16 -top-20 -z-10 h-48 w-48 rounded-full bg-blue-500/[0.08] blur-[80px]" />

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="h-5 w-1 rounded-full bg-gradient-to-b from-blue-400 to-cyan-400" />

            <span className="text-sm font-bold text-slate-100">
              {label}
            </span>

            <span
              className={[
                'rounded-md border px-2 py-0.5',
                'text-[9px] font-bold uppercase tracking-wider',
                hasPayload
                  ? 'border-emerald-400/20 bg-emerald-500/[0.08] text-emerald-300'
                  : 'border-slate-500/20 bg-slate-500/[0.08] text-slate-400',
              ].join(' ')}
            >
              {hasPayload ? 'Configured' : 'Not configured'}
            </span>
          </div>

          {description && (
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {description}
            </p>
          )}
        </div>

        <div className="shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setExpanded(true)}
            disabled={disabled}
          >
            <span className="mr-1.5 text-cyan-300">
              {hasPayload ? '✎' : '＋'}
            </span>
            {hasPayload ? 'Edit message' : 'Add message'}
          </Button>
        </div>
      </div>

      {/* Message summary */}
      <div className="mt-4">
        {hasPayload ? (
          <div className="relative overflow-hidden rounded-xl border border-blue-400/15 bg-[#081525]/75 p-3.5">
            <div className="absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-blue-400 to-cyan-400" />

            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-blue-400/20 bg-blue-500/10 text-xs text-cyan-300">
                ▤
              </span>

              <span className="text-[10px] font-bold uppercase tracking-[0.13em] text-slate-500">
                Message preview
              </span>
            </div>

            <p className="mt-3 break-words text-xs leading-relaxed text-slate-300">
              {preview.slice(0, 120)}
              {preview.length > 120 ? '…' : ''}
            </p>

            <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2">
              <span className="text-[10px] text-slate-600">
                {preview.length} preview characters
              </span>

              <span className="text-[10px] font-semibold text-cyan-400/80">
                Ready to edit
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-white/[0.12] bg-[#081525]/50 px-4 py-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/15 bg-blue-500/[0.08] text-lg text-cyan-300">
              ＋
            </div>

            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-300">
                No message configured
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Add content and embeds using Message Studio.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between">
        <span className="text-[10px] font-medium uppercase tracking-wider text-slate-600">
          Nexus Message Editor
        </span>

        <span className="text-[10px] text-slate-500">
          {hasPayload ? '1+ message element' : 'Empty payload'}
        </span>
      </div>
    </div>
  );
}
