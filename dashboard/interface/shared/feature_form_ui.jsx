
/**
 * Nexus — feature_form_ui.jsx
 *
 * Schema-driven feature configuration form.
 */

import { useEffect, useMemo, useState } from 'react';
import { useGuild } from '../layout/app_shell_ui.jsx';
import { useSaveState } from '../context/changes_context.jsx';
import { useToast } from '../context/toast_context.jsx';
import { api, ApiError } from '../lib/api_client.js';
import Card, { CardBody, CardHeader, CardFooter } from './card_ui.jsx';
import Button from './button_ui.jsx';
import { Toggle } from './form_field_ui.jsx';
import FieldRenderer from './field_renderer_ui.jsx';

function buildDefaults(schema) {
  const cfg = {};
  for (const field of schema.fields ?? []) {
    if (field.default !== undefined) {
      if (field.name.includes('.')) {
        const parts = field.name.split('.');
        let cursor = cfg;
        for (let i = 0; i < parts.length - 1; i++) {
          cursor[parts[i]] = cursor[parts[i]] ?? {};
          cursor = cursor[parts[i]];
        }
        cursor[parts[parts.length - 1]] = field.default;
      } else {
        cfg[field.name] = field.default;
      }
    }
  }
  return cfg;
}

function shallowDirty(a, b) {
  return JSON.stringify(a) !== JSON.stringify(b);
}

const panelClass =
  'overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#14233a] via-[#101c30] to-[#0b1626] shadow-[0_12px_40px_rgba(0,0,0,0.18)] backdrop-blur-xl';

const eyebrowClass =
  'text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-400';

export default function FeatureForm({ featureKey, schema }) {
  const { guild, reload } = useGuild();
  const toast = useToast();

  const [enabled, setEnabled] = useState(schema.defaultEnabled ?? false);
  const [config, setConfig] = useState(() => buildDefaults(schema));
  const [initial, setInitial] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(null);

  // ── Load feature ───────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await api.get(`/guilds/${guild.guildId}/features/${featureKey}`);
        if (cancelled) return;
        const initialConfig = { ...buildDefaults(schema), ...(data.config ?? {}) };
        setEnabled(data.enabled);
        setConfig(initialConfig);
        setInitial({ enabled: data.enabled, config: initialConfig });
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          const defaultConfig = buildDefaults(schema);
          setEnabled(schema.defaultEnabled ?? false);
          setConfig(defaultConfig);
          setInitial({ enabled: schema.defaultEnabled ?? false, config: defaultConfig });
        } else {
          setLoadError(err?.message ?? 'Failed to load feature');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [guild.guildId, featureKey, schema]);

  const isDirty = initial && (
    enabled !== initial.enabled ||
    shallowDirty(config, initial.config)
  );

  // ── Register with global changes bar ────────────────────
  const { setDirty } = useSaveState(`feature:${featureKey}`, {
    onSave: async () => {
      if (!initial) return;
      setSaving(true);
      try {
        await api.patch(`/guilds/${guild.guildId}/features/${featureKey}`, { enabled, config });
        setInitial({ enabled, config });
        toast.success('Saved', `${schema.label} updated.`);
        await reload();
      } catch (err) {
        toast.error('Save failed', err?.message ?? 'Unknown error');
        throw err;
      } finally {
        setSaving(false);
      }
    },
    onDiscard: () => {
      if (!initial) return;
      setEnabled(initial.enabled);
      setConfig(initial.config);
    },
  });

  useEffect(() => { setDirty(!!isDirty); }, [isDirty, setDirty]);

  const discard = () => {
    if (!initial) return;
    setEnabled(initial.enabled);
    setConfig(initial.config);
    toast.info('Changes discarded');
  };

  const save = async () => {
    if (!initial) return;
    setSaving(true);
    try {
      await api.patch(`/guilds/${guild.guildId}/features/${featureKey}`, { enabled, config });
      setInitial({ enabled, config });
      toast.success('Saved', `${schema.label} updated.`);
      await reload();
    } catch (err) {
      toast.error('Save failed', err?.message ?? 'Unknown error');
    } finally {
      setSaving(false);
    }
  };

  const visibleFields = useMemo(
    () => (schema.fields ?? []).filter((f) => !f.dependsOn || config[f.dependsOn] === true),
    [schema.fields, config],
  );

  // ── Loading state ───────────────────────────────────────
  if (loading) {
    return (
      <div className="relative space-y-5 animate-nx-fade-in">
        <div className="pointer-events-none absolute -left-16 top-0 -z-10 h-48 w-48 rounded-full bg-blue-500/[0.08] blur-[90px]" />

        <header className="space-y-2">
          <p className={eyebrowClass}>Nexus control panel</p>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {schema.label}
          </h1>
          {schema.description && (
            <p className="max-w-2xl text-sm leading-relaxed text-slate-400">
              {schema.description}
            </p>
          )}
        </header>

        <div className={`${panelClass} p-8`}>
          <div className="flex flex-col items-center justify-center gap-4 py-8 text-center">
            <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/10">
              <span className="h-6 w-6 animate-spin rounded-full border-2 border-cyan-300 border-t-transparent" />
              <span className="absolute inset-0 rounded-2xl bg-blue-400/[0.04] blur-xl" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-200">
                Loading configuration
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Fetching your server feature settings…
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Error state ─────────────────────────────────────────
  if (loadError) {
    return (
      <div className="relative space-y-5 animate-nx-fade-in">
        <header className="space-y-2">
          <p className={eyebrowClass}>Nexus control panel</p>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {schema.label}
          </h1>
        </header>

        <div className={`${panelClass} p-6 sm:p-8`}>
          <div className="mx-auto flex max-w-lg flex-col items-center py-6 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-red-400/20 bg-red-500/[0.08] text-2xl text-red-300">
              !
            </div>

            <h2 className="text-base font-bold text-white">
              Configuration unavailable
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-red-300/90">
              {loadError}
            </p>

            <Button
              variant="secondary"
              onClick={() => window.location.reload()}
            >
              Retry loading
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── Main form ───────────────────────────────────────────
  return (
    <div className="relative space-y-5 animate-nx-fade-in">
      <div className="pointer-events-none absolute -left-20 top-10 -z-10 h-64 w-64 rounded-full bg-blue-600/[0.07] blur-[100px]" />
      <div className="pointer-events-none absolute -right-16 top-72 -z-10 h-64 w-64 rounded-full bg-cyan-500/[0.05] blur-[100px]" />

      {/* Page header */}
      <header className={`${panelClass} relative p-5 sm:p-6`}>
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent" />

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className={eyebrowClass}>Nexus control panel</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {schema.label}
            </h1>
            {schema.description && (
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
                {schema.description}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${enabled ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.6)]' : 'bg-slate-500'}`} />
            <span className={`rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${
              enabled
                ? 'border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300'
                : 'border-slate-500/20 bg-slate-500/[0.07] text-slate-400'
            }`}>
              {enabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>
        </div>
      </header>

      {/* Feature toggle */}
      <div className={`${panelClass} p-4 sm:p-5`}>
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-400/20 bg-blue-500/10 text-sm text-cyan-300">
            ◈
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">
              Feature status
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Control whether this feature is active on your server.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-[#091525]/70 p-4">
          <Toggle
            label="Feature enabled"
            description="When off, this feature is completely inactive on this server."
            checked={enabled}
            onChange={setEnabled}
            disabled={saving}
          />
        </div>
      </div>

      {/* Configuration */}
      {visibleFields.length > 0 && (
        <div className={`${panelClass} relative`}>
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/40 to-transparent" />

          <div className="border-b border-white/[0.06] p-4 sm:p-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <p className={eyebrowClass}>Feature settings</p>
                <h2 className="mt-1 text-base font-bold text-white">
                  Configuration
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  All changes require Save to take effect.
                </p>
              </div>

              <span className="w-fit rounded-full border border-blue-400/20 bg-blue-500/[0.08] px-3 py-1 text-[10px] font-semibold text-blue-300">
                {visibleFields.length} setting{visibleFields.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <div className="space-y-1 p-4 sm:p-5">
            {visibleFields.map((field) => (
              <div
                key={field.name}
                className="rounded-xl border border-transparent p-2 transition-colors duration-200 hover:border-white/[0.05] hover:bg-white/[0.015] motion-reduce:transition-none"
              >
                <FieldRenderer
                  field={field}
                  parentConfig={config}
                  onChange={setConfig}
                  featureKey={featureKey}
                  disabled={saving}
                />
              </div>
            ))}
          </div>

          <div className="border-t border-white/[0.06] bg-[#091525]/50 p-4 sm:px-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <span className={`flex items-center gap-2 text-xs font-medium ${
                isDirty ? 'text-amber-300' : 'text-emerald-300'
              }`}>
                <span className={`h-2 w-2 rounded-full ${
                  isDirty ? 'bg-amber-400' : 'bg-emerald-400'
                }`} />
                {isDirty ? 'Unsaved changes' : 'All changes saved'}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  onClick={discard}
                  disabled={!isDirty || saving}
                >
                  Discard
                </Button>
                <Button
                  onClick={save}
                  disabled={!isDirty}
                  loading={saving}
                >
                  Save changes
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Command-controlled feature */}
      {visibleFields.length === 0 && (
        <div className={`${panelClass} p-5 sm:p-6`}>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/[0.07] text-cyan-300">
                ⌘
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">
                  Command-controlled feature
                </h2>
                <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-400">
                  This feature is configured through bot commands — enable it here, then use the commands.
                </p>
              </div>
            </div>

            <Button
              onClick={save}
              disabled={!isDirty}
              loading={saving}
            >
              Save
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
