
/**
 * Nexus — embed_builder_ui.jsx
 * Premium Koya-inspired layout with original Nexus branding.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import MessageInput from './message_input_ui.jsx';
import ColorPicker from './color_picker_ui.jsx';
import DiscordPreview from './discord_preview_ui.jsx';
import { DISCORD_LIMITS } from '../../../bot/global_addons/discord_limits.js';
import {
  buildEmptyEmbed,
  buildEmptyPayload,
  normalizeMessagePayload,
  validateMessagePayload,
} from '../../../bot/global_addons/embed_renderer.js';

// ────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────

function cloneEmbed(embed) {
  return JSON.parse(JSON.stringify(embed));
}

// ────────────────────────────────────────────────────────────
// Shared visual styles
// ────────────────────────────────────────────────────────────

const panelClass =
  'overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101a2c]/90 shadow-[0_12px_40px_rgba(0,0,0,0.18)] backdrop-blur-xl';

const buttonBase =
  'inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-400/40 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none';

const subtleButton =
  `${buttonBase} border-white/[0.09] bg-white/[0.04] text-slate-300 hover:border-blue-400/30 hover:bg-blue-500/10 hover:text-white`;

const primaryButton =
  `${buttonBase} border-blue-400/30 bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-950/30 hover:from-blue-500 hover:to-cyan-400`;

// ────────────────────────────────────────────────────────────
// Section
// ────────────────────────────────────────────────────────────

function Section({ title, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="group overflow-hidden rounded-2xl border border-white/[0.07] bg-[#111e32]/80 transition-all duration-200 hover:border-blue-400/20 motion-reduce:transition-none">
      <button
        type="button"
        onClick={() => setOpen((s) => !s)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-blue-500/[0.04] sm:px-5"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="h-5 w-1 shrink-0 rounded-full bg-gradient-to-b from-blue-400 to-cyan-400 opacity-80 transition-opacity group-hover:opacity-100" />
          <span className="truncate text-xs font-bold uppercase tracking-[0.13em] text-slate-200">
            {title}
          </span>
        </div>

        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-sm text-slate-400 transition-all duration-200 ${open ? 'rotate-180 border-blue-400/20 text-blue-300' : ''}`}>
          ⌄
        </span>
      </button>

      {open && (
        <div className="space-y-4 border-t border-white/[0.06] bg-[#0c1728]/50 p-4 sm:p-5">
          {children}
        </div>
      )}
    </section>
  );
}

// ────────────────────────────────────────────────────────────
// Field row
// ────────────────────────────────────────────────────────────

function FieldRow({
  field,
  index,
  total,
  onChange,
  onMove,
  onDelete,
  variableOptions,
  mentionOptions,
  disabled,
}) {
  return (
    <div className="group/field space-y-3 rounded-xl border border-white/[0.07] bg-[#0a1424]/70 p-3 transition-all duration-200 hover:border-blue-400/20 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-blue-400/20 bg-blue-500/10 text-[11px] font-bold text-blue-300">
            {index + 1}
          </span>
          <span className="text-xs font-semibold text-slate-200">
            Embed field {index + 1}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onMove(index, -1)}
            disabled={disabled || index === 0}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.04] text-xs text-slate-300 transition hover:border-blue-400/30 hover:bg-blue-500/10 hover:text-white disabled:opacity-30"
            title="Move up"
          >
            ↑
          </button>

          <button
            type="button"
            onClick={() => onMove(index, 1)}
            disabled={disabled || index === total - 1}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.04] text-xs text-slate-300 transition hover:border-blue-400/30 hover:bg-blue-500/10 hover:text-white disabled:opacity-30"
            title="Move down"
          >
            ↓
          </button>

          <button
            type="button"
            onClick={() => onDelete(index)}
            disabled={disabled}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-400/10 bg-red-500/[0.06] text-xs text-red-300 transition hover:border-red-400/30 hover:bg-red-500/15 disabled:opacity-30"
            title="Delete field"
          >
            ✕
          </button>
        </div>
      </div>

      <MessageInput
        label="Name"
        value={field.name}
        onChange={(v) => onChange(index, { ...field, name: v })}
        maxLength={DISCORD_LIMITS.embed.fieldName}
        showVariables
        variableOptions={variableOptions}
        showMentions
        mentionOptions={mentionOptions}
        disabled={disabled}
      />

      <MessageInput
        label="Value"
        value={field.value}
        onChange={(v) => onChange(index, { ...field, value: v })}
        maxLength={DISCORD_LIMITS.embed.fieldValue}
        multiline
        rows={2}
        showVariables
        variableOptions={variableOptions}
        showMentions
        mentionOptions={mentionOptions}
        disabled={disabled}
      />

      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-xs text-slate-300 transition hover:border-blue-400/20">
        <input
          type="checkbox"
          checked={!!field.inline}
          onChange={(e) => onChange(index, { ...field, inline: e.target.checked })}
          disabled={disabled}
          className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-800 text-blue-500 focus:ring-blue-500"
        />
        Inline field
        <span className="ml-auto text-[10px] text-slate-500">
          Display side by side
        </span>
      </label>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Main builder
// ────────────────────────────────────────────────────────────

export default function EmbedBuilder({
  value,
  onChange,
  variableOptions = [],
  mentionOptions = null,
  scope,
  disabled = false,
  showPreview = true,
  onSaveTemplate = null,
  saveTemplateLoading = false,
}) {
  const [activeEmbed, setActiveEmbed] = useState(0);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState(null);
  const [showImport, setShowImport] = useState(false);

  const payload = useMemo(
    () => normalizeMessagePayload(value ?? buildEmptyPayload()),
    [value],
  );

  useEffect(() => {
    if (activeEmbed >= payload.embeds.length) {
      setActiveEmbed(Math.max(0, payload.embeds.length - 1));
    }
  }, [payload.embeds.length, activeEmbed]);

  const validation = useMemo(
    () => validateMessagePayload(payload),
    [payload],
  );

  // ── Mutators ──────────────────────────────────────────────

  const setContent = useCallback(
    (content) => onChange({ ...payload, content }),
    [payload, onChange],
  );

  const setEmbedField = useCallback(
    (path, newValue) => {
      const embed = payload.embeds[activeEmbed];
      if (!embed) return;

      const nextEmbed = { ...embed };
      const keys = path.split('.');
      let cursor = nextEmbed;

      for (let i = 0; i < keys.length - 1; i++) {
        cursor[keys[i]] = { ...cursor[keys[i]] };
        cursor = cursor[keys[i]];
      }

      cursor[keys[keys.length - 1]] = newValue;

      const embeds = payload.embeds.map((e, i) =>
        i === activeEmbed ? nextEmbed : e,
      );

      onChange({ ...payload, embeds });
    },
    [payload, activeEmbed, onChange],
  );

  const setField = useCallback(
    (index, updatedField) => {
      const embed = payload.embeds[activeEmbed];
      if (!embed) return;

      const fields = embed.fields.map((f, i) =>
        i === index ? updatedField : f,
      );

      setEmbedField('fields', fields);
    },
    [payload, activeEmbed, setEmbedField],
  );

  const addField = useCallback(() => {
    const embed = payload.embeds[activeEmbed];
    if (!embed) return;
    if (embed.fields.length >= DISCORD_LIMITS.embed.fields) return;

    setEmbedField('fields', [
      ...embed.fields,
      { name: '', value: '', inline: false },
    ]);
  }, [payload, activeEmbed, setEmbedField]);

  const moveField = useCallback(
    (index, direction) => {
      const embed = payload.embeds[activeEmbed];
      if (!embed) return;

      const target = index + direction;
      if (target < 0 || target >= embed.fields.length) return;

      const fields = [...embed.fields];
      const [moved] = fields.splice(index, 1);
      fields.splice(target, 0, moved);

      setEmbedField('fields', fields);
    },
    [payload, activeEmbed, setEmbedField],
  );

  const deleteField = useCallback(
    (index) => {
      const embed = payload.embeds[activeEmbed];
      if (!embed) return;

      setEmbedField(
        'fields',
        embed.fields.filter((_, i) => i !== index),
      );
    },
    [payload, activeEmbed, setEmbedField],
  );

  // ── Embed actions ─────────────────────────────────────────

  const addEmbed = useCallback(() => {
    if (payload.embeds.length >= DISCORD_LIMITS.message.embeds) return;

    onChange({
      ...payload,
      embeds: [...payload.embeds, buildEmptyEmbed()],
    });

    setActiveEmbed(payload.embeds.length);
  }, [payload, onChange]);

  const duplicateEmbed = useCallback(() => {
    if (payload.embeds.length >= DISCORD_LIMITS.message.embeds) return;

    const copy = cloneEmbed(payload.embeds[activeEmbed]);
    const embeds = [...payload.embeds, copy];

    onChange({ ...payload, embeds });
    setActiveEmbed(embeds.length - 1);
  }, [payload, activeEmbed, onChange]);

  const deleteEmbed = useCallback(
    (index) => {
      if (payload.embeds.length === 0) return;

      const embeds = payload.embeds.filter((_, i) => i !== index);

      onChange({ ...payload, embeds });
      setActiveEmbed((cur) =>
        Math.max(0, Math.min(cur, embeds.length - 1)),
      );
    },
    [payload, onChange],
  );

  const resetEditor = useCallback(() => {
    onChange(buildEmptyPayload());
    setActiveEmbed(0);
  }, [onChange]);

  // ── Import / Export ───────────────────────────────────────

  const exportJson = useCallback(
    () => JSON.stringify(payload, null, 2),
    [payload],
  );

  const applyImport = useCallback(() => {
    try {
      const parsed = JSON.parse(importText);
      const normalized = normalizeMessagePayload(parsed);

      onChange(normalized);
      setImportError(null);
      setShowImport(false);
      setImportText('');
    } catch (err) {
      setImportError(err.message || 'Invalid JSON.');
    }
  }, [importText, onChange]);

  const copyExport = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(exportJson());
    } catch {
      // Clipboard may be unavailable (http origin, missing permission)
    }
  }, [exportJson]);

  const embed = payload.embeds[activeEmbed];
  const colorHex = embed?.color ?? null;


  return (
    <div className="relative space-y-6 text-slate-200">
      {/* Ambient background */}
      <div className="pointer-events-none absolute -left-16 top-10 -z-10 h-64 w-64 rounded-full bg-blue-600/[0.08] blur-[100px]" />
      <div className="pointer-events-none absolute -right-16 top-80 -z-10 h-64 w-64 rounded-full bg-cyan-500/[0.06] blur-[100px]" />

      {/* Studio header */}
      <div className={`${panelClass} relative`}>
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent" />

        <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-blue-400/20 bg-gradient-to-br from-blue-500/20 to-cyan-400/10 text-xl shadow-lg shadow-blue-950/30">
              ✦
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                  Message Studio
                </h2>
                <span className="rounded-full border border-cyan-400/20 bg-cyan-400/[0.08] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                  Nexus
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Design Discord messages and embeds with live preview
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowImport((s) => !s)}
              disabled={disabled}
              className={subtleButton}
            >
              {showImport ? 'Close import' : 'Import JSON'}
            </button>

            <button
              type="button"
              onClick={copyExport}
              disabled={disabled}
              className={subtleButton}
            >
              Copy JSON
            </button>

            <button
              type="button"
              onClick={resetEditor}
              disabled={disabled}
              className={`${buttonBase} border-red-400/15 bg-red-500/[0.06] text-red-300 hover:border-red-400/30 hover:bg-red-500/10`}
            >
              Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 border-t border-white/[0.06] sm:grid-cols-4">
          <div className="border-r border-white/[0.06] px-5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Embeds
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-white">
              {payload.embeds.length}
              <span className="ml-1 text-xs font-medium text-slate-500">
                / {DISCORD_LIMITS.message.embeds}
              </span>
            </p>
          </div>

          <div className="border-r border-white/[0.06] px-5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Message
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-white">
              {payload.content?.length ?? 0}
              <span className="ml-1 text-xs font-medium text-slate-500">
                chars
              </span>
            </p>
          </div>

          <div className="border-r border-white/[0.06] px-5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Fields
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-white">
              {embed?.fields?.length ?? 0}
              <span className="ml-1 text-xs font-medium text-slate-500">
                / {DISCORD_LIMITS.embed.fields}
              </span>
            </p>
          </div>

          <div className="px-5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Validation
            </p>
            <p className={`mt-1 text-sm font-bold ${validation.length ? 'text-amber-300' : 'text-emerald-300'}`}>
              {validation.length ? `${validation.length} issue(s)` : 'All clear'}
            </p>
          </div>
        </div>
      </div>

      {/* Import panel */}
      {showImport && (
        <div className={`${panelClass} space-y-4 p-4 sm:p-5`}>
          <div>
            <h3 className="text-sm font-bold text-white">Import message JSON</h3>
            <p className="mt-1 text-xs text-slate-400">
              Paste a message payload to load it into the editor.
            </p>
          </div>

          <textarea
            value={importText}
            onChange={(e) => {
              setImportText(e.target.value);
              setImportError(null);
            }}
            disabled={disabled}
            rows={7}
            placeholder={'{\n  "content": "Hello!",\n  "embeds": []\n}'}
            className="w-full rounded-xl border border-white/[0.08] bg-[#081321] p-3 font-mono text-xs text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-blue-400/40 focus:ring-2 focus:ring-blue-500/10"
          />

          {importError && (
            <p className="rounded-lg border border-red-400/15 bg-red-500/[0.07] px-3 py-2 text-xs text-red-300">
              {importError}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowImport(false);
                setImportError(null);
              }}
              className={subtleButton}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={applyImport}
              disabled={disabled || !importText.trim()}
              className={primaryButton}
            >
              Apply JSON
            </button>
          </div>
        </div>
      )}

      {/* Validation messages */}
      {validation.length > 0 && (
        <div className="rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-amber-300">⚠</span>
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">
              Validation warnings
            </h3>
          </div>
          <ul className="space-y-1.5 pl-5 text-xs text-amber-100/75">
            {validation.map((item, index) => (
              <li key={index} className="list-disc">
                {typeof item === 'string' ? item : item.message ?? JSON.stringify(item)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Editor and preview */}
      <div className={`grid min-w-0 gap-5 ${showPreview ? 'grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.85fr)]' : 'grid-cols-1'}`}>
        {/* Left: Editor */}
        <div className="min-w-0 space-y-4">
          {/* Message content */}
          <Section title="Message content">
            <div className="space-y-2">
              <MessageInput
                label="Plain message"
                value={payload.content ?? ''}
                onChange={setContent}
                maxLength={DISCORD_LIMITS.message.content}
                multiline
                rows={4}
                showVariables
                variableOptions={variableOptions}
                showMentions
                mentionOptions={mentionOptions}
                disabled={disabled}
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Text displayed above the embeds</span>
                <span className="tabular-nums">
                  {payload.content?.length ?? 0} / {DISCORD_LIMITS.message.content}
                </span>
              </div>
            </div>
          </Section>

          {/* Embed tabs */}
          <div className={`${panelClass} p-4 sm:p-5`}>
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-sm font-bold text-white">Embed builder</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Create and customize multiple embeds
                </p>
              </div>

              <button
                type="button"
                onClick={addEmbed}
                disabled={disabled || payload.embeds.length >= DISCORD_LIMITS.message.embeds}
                className={primaryButton}
              >
                + Add embed
              </button>
            </div>

            {payload.embeds.length > 0 ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {payload.embeds.map((item, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setActiveEmbed(index)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-200 ${
                        activeEmbed === index
                          ? 'border-blue-400/40 bg-gradient-to-r from-blue-500/20 to-cyan-500/10 text-white shadow-lg shadow-blue-950/20'
                          : 'border-white/[0.07] bg-white/[0.025] text-slate-400 hover:border-blue-400/20 hover:text-slate-200'
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${activeEmbed === index ? 'bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.7)]' : 'bg-slate-600'}`} />
                      Embed {index + 1}
                    </button>
                  ))}
                </div>

                {embed && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.06] pt-4">
                    <button
                      type="button"
                      onClick={duplicateEmbed}
                      disabled={disabled || payload.embeds.length >= DISCORD_LIMITS.message.embeds}
                      className={subtleButton}
                    >
                      Duplicate
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteEmbed(activeEmbed)}
                      disabled={disabled}
                      className={`${buttonBase} border-red-400/15 bg-red-500/[0.06] text-red-300 hover:border-red-400/30 hover:bg-red-500/10`}
                    >
                      Delete embed
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-white/[0.12] bg-white/[0.02] px-5 py-10 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/10 text-xl text-blue-300">
                  ✦
                </div>
                <p className="text-sm font-semibold text-slate-200">
                  No embeds yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Add an embed to start designing your message.
                </p>
                <button
                  type="button"
                  onClick={addEmbed}
                  disabled={disabled}
                  className={`${primaryButton} mt-4`}
                >
                  Create first embed
                </button>
              </div>
            )}
          </div>

          {/* Active embed editor */}
          {embed && (
            <>
              <Section title="Author">
                <MessageInput
                  label="Author name"
                  value={embed.author?.name ?? ''}
                  onChange={(v) => setEmbedField('author.name', v)}
                  maxLength={DISCORD_LIMITS.embed.authorName}
                  showVariables
                  variableOptions={variableOptions}
                  disabled={disabled}
                />

                <MessageInput
                  label="Author icon URL"
                  value={embed.author?.icon_url ?? ''}
                  onChange={(v) => setEmbedField('author.icon_url', v)}
                  disabled={disabled}
                />

                <MessageInput
                  label="Author URL"
                  value={embed.author?.url ?? ''}
                  onChange={(v) => setEmbedField('author.url', v)}
                  disabled={disabled}
                />
              </Section>

              <Section title="Title and description">
                <MessageInput
                  label="Title"
                  value={embed.title ?? ''}
                  onChange={(v) => setEmbedField('title', v)}
                  maxLength={DISCORD_LIMITS.embed.title}
                  showVariables
                  variableOptions={variableOptions}
                  disabled={disabled}
                />

                <MessageInput
                  label="Title URL"
                  value={embed.url ?? ''}
                  onChange={(v) => setEmbedField('url', v)}
                  disabled={disabled}
                />

                <MessageInput
                  label="Description"
                  value={embed.description ?? ''}
                  onChange={(v) => setEmbedField('description', v)}
                  maxLength={DISCORD_LIMITS.embed.description}
                  multiline
                  rows={6}
                  showVariables
                  variableOptions={variableOptions}
                  showMentions
                  mentionOptions={mentionOptions}
                  disabled={disabled}
                />

                <div className="rounded-xl border border-white/[0.06] bg-[#0a1424]/60 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">
                      Embed color
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {colorHex || 'No color'}
                    </span>
                  </div>
                  <ColorPicker
                    value={colorHex}
                    onChange={(v) => setEmbedField('color', v)}
                    allowNone
                    disabled={disabled}
                  />
                </div>
              </Section>

              <Section title="Fields">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-400">
                    Add up to {DISCORD_LIMITS.embed.fields} fields to your embed.
                  </p>
                  <span className="rounded-full border border-blue-400/20 bg-blue-500/10 px-2.5 py-1 text-[10px] font-semibold text-blue-300">
                    {embed.fields.length} / {DISCORD_LIMITS.embed.fields}
                  </span>
                </div>

                {embed.fields.map((field, index) => (
                  <FieldRow
                    key={index}
                    field={field}
                    index={index}
                    total={embed.fields.length}
                    onChange={setField}
                    onMove={moveField}
                    onDelete={deleteField}
                    variableOptions={variableOptions}
                    mentionOptions={mentionOptions}
                    disabled={disabled}
                  />
                ))}

                <button
                  type="button"
                  onClick={addField}
                  disabled={disabled || embed.fields.length >= DISCORD_LIMITS.embed.fields}
                  className={`${subtleButton} w-full border-dashed py-3`}
                >
                  + Add field
                </button>
              </Section>

              <Section title="Media">
                <MessageInput
                  label="Thumbnail URL"
                  value={embed.thumbnail?.url ?? ''}
                  onChange={(v) => setEmbedField('thumbnail.url', v)}
                  disabled={disabled}
                />

                <MessageInput
                  label="Main image URL"
                  value={embed.image?.url ?? ''}
                  onChange={(v) => setEmbedField('image.url', v)}
                  disabled={disabled}
                />
              </Section>

              <Section title="Footer and timestamp">
                <MessageInput
                  label="Footer text"
                  value={embed.footer?.text ?? ''}
                  onChange={(v) => setEmbedField('footer.text', v)}
                  maxLength={DISCORD_LIMITS.embed.footerText}
                  showVariables
                  variableOptions={variableOptions}
                  disabled={disabled}
                />

                <MessageInput
                  label="Footer icon URL"
                  value={embed.footer?.icon_url ?? ''}
                  onChange={(v) => setEmbedField('footer.icon_url', v)}
                  disabled={disabled}
                />

                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/[0.07] bg-[#0a1424]/60 p-3 text-xs text-slate-300 transition hover:border-blue-400/20">
                  <input
                    type="checkbox"
                    checked={!!embed.timestamp}
                    onChange={(e) =>
                      setEmbedField(
                        'timestamp',
                        e.target.checked ? new Date().toISOString() : null,
                      )
                    }
                    disabled={disabled}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-blue-500 focus:ring-blue-500"
                  />
                  <span>
                    <span className="block font-semibold text-slate-200">
                      Show timestamp
                    </span>
                    <span className="mt-0.5 block text-[10px] text-slate-500">
                      Display a timestamp in the embed footer
                    </span>
                  </span>
                </label>
              </Section>
            </>
          )}

          {/* Template action */}
          {onSaveTemplate && (
            <div className={`${panelClass} flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center`}>
              <div>
                <h3 className="text-sm font-bold text-white">Save as template</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Reuse this message design later.
                </p>
              </div>
              <button
                type="button"
                onClick={onSaveTemplate}
                disabled={disabled || saveTemplateLoading}
                className={primaryButton}
              >
                {saveTemplateLoading ? 'Saving…' : 'Save template'}
              </button>
            </div>
          )}

          {/* JSON preview */}
          <Section title="JSON payload" defaultOpen={false}>
            <pre className="max-h-80 overflow-auto rounded-xl border border-white/[0.07] bg-[#07111f] p-4 font-mono text-[11px] leading-relaxed text-cyan-100/80">
              {exportJson()}
            </pre>
            <button
              type="button"
              onClick={copyExport}
              className={subtleButton}
            >
              Copy payload
            </button>
          </Section>
               </div>
      </div>
    </div>
  );
}

     