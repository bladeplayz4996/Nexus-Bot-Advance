
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useGuild } from '../layout/app_shell_ui.jsx';
import { useSaveState } from '../context/changes_context.jsx';
import { useToast } from '../context/toast_context.jsx';
import { api } from '../lib/api_client.js';
import Card, { CardBody, CardHeader, CardFooter } from '../shared/card_ui.jsx';
import Button from '../shared/button_ui.jsx';
import { TextInput, Select } from '../shared/form_field_ui.jsx';
import RolePicker from '../shared/role_picker_ui.jsx';
import SectionPlaceholder from '../shared/section_placeholder_ui.jsx';

function pickForm(guild) {
  return {
    prefix: guild?.prefix ?? '!',
    language: guild?.language ?? 'en',
    timezone: guild?.timezone ?? 'UTC',
    accessMode: guild?.dashboard?.accessMode ?? 'admins',
    staffRoles: guild?.dashboard?.staffRoles ?? [],
    adminRoles: guild?.dashboard?.adminRoles ?? [],
  };
}

function shallowEqual(a, b) {
  return (
    a.prefix === b.prefix &&
    a.language === b.language &&
    a.timezone === b.timezone &&
    a.accessMode === b.accessMode &&
    JSON.stringify(a.staffRoles) === JSON.stringify(b.staffRoles) &&
    JSON.stringify(a.adminRoles) === JSON.stringify(b.adminRoles)
  );
}

function GeneralMain() {
  const { guild } = useGuild();
  if (!guild) return null;

  const features = guild.features ?? {};
  const enabledFeatures = Object.entries(features).filter(([, v]) => v?.enabled !== false);

  return (
    <div className="space-y-6 animate-nx-fade-in">
      <header className="relative overflow-hidden rounded-2xl border border-blue-400/15 bg-gradient-to-br from-[#111d35] via-[#0d172b] to-[#0a1222] p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="relative">
          <div className="mb-3 flex items-center gap-2">
            <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300">
              Nexus Control Panel
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {guild.name ?? 'Server overview'}
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Manage and monitor your server configuration.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-black/20 px-3 py-2">
            <span className="text-xs text-slate-500">Server ID</span>
            <span className="font-mono text-xs text-slate-200">{guild.guildId}</span>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardBody>
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Command prefix</div>
              <span className="rounded-lg bg-blue-500/10 p-2 text-blue-300">⌘</span>
            </div>
            <div className="mt-3 font-mono text-2xl font-bold text-white">{guild.prefix}</div>
            <p className="mt-1 text-xs text-slate-500">Legacy message commands</p>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Language</div>
              <span className="rounded-lg bg-cyan-500/10 p-2 text-cyan-300">文</span>
            </div>
            <div className="mt-3 font-mono text-2xl font-bold text-white">{guild.language}</div>
            <p className="mt-1 text-xs text-slate-500">Bot response language</p>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Access mode</div>
              <span className="rounded-lg bg-indigo-500/10 p-2 text-indigo-300">⌑</span>
            </div>
            <div className="mt-3 font-mono text-2xl font-bold text-white">
              {guild.dashboard?.accessMode ?? 'admins'}
            </div>
            <p className="mt-1 text-xs text-slate-500">Dashboard permission policy</p>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Feature status"
          description={`${enabledFeatures.length} of ${Object.keys(features).length} features enabled.`}
        />
        <CardBody>
          {Object.keys(features).length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-8 text-center">
              <div className="text-2xl text-slate-500">◇</div>
              <p className="mt-2 text-sm font-medium text-slate-300">No features configured yet</p>
              <p className="mt-1 text-xs text-slate-500">Your server's feature status will appear here.</p>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {Object.entries(features).map(([key, val]) => {
                const enabled = val?.enabled !== false;
                return (
                  <span
                    key={key}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                      enabled
                        ? 'border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300'
                        : 'border-slate-500/20 bg-slate-500/[0.06] text-slate-400'
                    }`}
                  >
                    <span className={enabled ? 'text-emerald-400' : 'text-slate-500'}>
                      {enabled ? '●' : '○'}
                    </span>
                    <span className="font-mono">{key}</span>
                    <span className="text-[10px] uppercase tracking-wider opacity-70">
                      {enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function GeneralSettings() {
  const { guild, reload } = useGuild();
  const toast = useToast();
  const { setDirty } = useSaveState('general-settings', {
    onSave: () => save(),
    onDiscard: () => discard(),
  });

  const [form, setForm] = useState(() => pickForm(guild));
  const [saving, setSaving] = useState(false);

  const initial = useMemo(() => pickForm(guild), [guild]);
  const isDirty = !shallowEqual(form, initial);

  useEffect(() => { setDirty(isDirty); }, [isDirty, setDirty]);
  useEffect(() => { setForm(initial); }, [initial]);

  const discard = () => { setForm(initial); toast.info('Changes discarded'); };

  const save = async () => {
    setSaving(true);
    try {
      await api.patch(`/guilds/${guild.guildId}`, {
        prefix: form.prefix,
        language: form.language,
        timezone: form.timezone,
        dashboard: {
          accessMode: form.accessMode,
          staffRoles: form.staffRoles,
          adminRoles: form.adminRoles,
        },
      });
      await reload();
      toast.success('Saved', 'Server settings updated.');
    } catch (err) {
      toast.error('Save failed', err?.message ?? 'Unknown error');
    } finally {
      setSaving(false);
    }
  };

  const prefixError = form.prefix.length < 1 || form.prefix.length > 5
    ? 'Prefix must be 1–5 characters.'
    : /\s/.test(form.prefix)
      ? 'Prefix cannot contain spaces.'
      : null;

  return (
    <div className="space-y-6 animate-nx-fade-in">
      <header className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.8)]" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
            General configuration
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Server settings
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-slate-400">
          Configure how Nexus works in this server. These settings apply only to{' '}
          <strong className="font-semibold text-slate-200">{guild.name}</strong>.
          Every Nexus server is isolated.
        </p>
      </header>

      <Card>
        <CardHeader
          title="General configuration"
          description="Basic bot settings for this Discord server."
        />
        <CardBody>
          <div className="space-y-5">
            <div className="rounded-xl border border-blue-400/10 bg-blue-500/[0.035] p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="text-blue-300">⌘</span>
                <span className="text-sm font-semibold text-slate-200">Command prefix</span>
              </div>
              <TextInput
                label="Command prefix"
                value={form.prefix}
                onChange={(e) => setForm((f) => ({ ...f, prefix: e.target.value }))}
                maxLength={5}
                help="Legacy prefix for message commands. Slash commands always start with /."
                error={prefixError}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                <div className="mb-3 flex items-center gap-2">
                  <span className="text-cyan-300">文</span>
                  <span className="text-sm font-semibold text-slate-200">Language</span>
                </div>
                <Select
                  label="Language"
                  value={form.language}
                  onChange={(v) => setForm((f) => ({ ...f, language: v }))}
                  options={[
                    { value: 'en', label: 'English' },
                    { value: 'es', label: 'Spanish' },
                    { value: 'fr', label: 'French' },
                    { value: 'de', label: 'German' },
                    { value: 'pt', label: 'Portuguese' },
                    { value: 'it', label: 'Italian' },
                  ]}
                  help="UI language for bot responses."
                />
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                <div className="mb-3 flex items-center gap-2">
                  <span className="text-indigo-300">◷</span>
                  <span className="text-sm font-semibold text-slate-200">Timezone</span>
                </div>
                <TextInput
                  label="Timezone"
                  value={form.timezone}
                  onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
                  maxLength={50}
                  help="Used for scheduled events, giveaways, and birthday announcements."
                />
              </div>
            </div>
          </div>
        </CardBody>
        <CardFooter>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className={`flex items-center gap-2 text-xs ${isDirty ? 'text-amber-300' : 'text-emerald-300'}`}>
              <span>{isDirty ? '●' : '✓'}</span>
              {isDirty ? 'Unsaved changes' : 'All changes saved'}
            </span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={discard} disabled={!isDirty || saving}>
                Discard
              </Button>
              <Button onClick={save} disabled={!isDirty} loading={saving}>
                Save changes
              </Button>
            </div>
          </div>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader
          title="Dashboard access"
          description="Control who can open and manage this server in the Nexus dashboard."
        />
        <CardBody>
          <div className="space-y-4">
            <div className="rounded-xl border border-indigo-400/10 bg-indigo-500/[0.035] p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="text-indigo-300">⌑</span>
                <span className="text-sm font-semibold text-slate-200">Access policy</span>
              </div>
              <Select
                label="Access mode"
                value={form.accessMode}
                onChange={(v) => setForm((f) => ({ ...f, accessMode: v }))}
                options={[
                  { value: 'owner', label: 'Owner only' },
                  { value: 'admins', label: 'Owner, admins, and manage-server' },
                  { value: 'roles', label: 'Owner, admins, and specific roles' },
                ]}
                help="Role-based access additionally checks the roles below."
              />
            </div>

            {form.accessMode === 'roles' && (
              <div className="space-y-4 rounded-xl border border-cyan-400/15 bg-cyan-500/[0.025] p-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">Role permissions</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Select the Discord roles that should receive dashboard access.
                  </p>
                </div>
                <div className="space-y-4">
                  <RolePicker
                    label="Staff roles"
                    values={form.staffRoles}
                    onChange={(staffRoles) => setForm((f) => ({ ...f, staffRoles }))}
                    help="Members with these roles can access the dashboard."
                  />
                  <div className="border-t border-white/[0.07]" />
                  <RolePicker
                    label="Admin roles"
                    values={form.adminRoles}
                    onChange={(adminRoles) => setForm((f) => ({ ...f, adminRoles }))}
                    help="Additional roles with dashboard access."
                  />
                </div>
              </div>
            )}
          </div>
        </CardBody>
        <CardFooter>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className={`flex items-center gap-2 text-xs ${isDirty ? 'text-amber-300' : 'text-emerald-300'}`}>
              <span>{isDirty ? '●' : '✓'}</span>
              {isDirty ? 'Unsaved changes' : 'All changes saved'}
            </span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={discard} disabled={!isDirty || saving}>
                Discard
              </Button>
              <Button onClick={save} disabled={!isDirty} loading={saving}>
                Save changes
              </Button>
            </div>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}

export default function GeneralPage() {
  const { itemKey } = useParams();

  switch (itemKey) {
    case 'main':
      return <GeneralMain />;

    case 'settings':
      return <GeneralSettings />;

    case 'custom-profile':
      return (
        <SectionPlaceholder
          title="Custom Profile"
          description="Discord only allows per-application identity, not per-server."
          note="Status and activity can be per-server. Name, avatar, and bio cannot. STEP 17 documents the Discord API restrictions."
        />
      );

    case 'role-connections':
      return (
        <SectionPlaceholder
          title="Role Connections"
          description="Linked-role metadata connections (Sapphire-style)."
        />
      );

    default:
      return <SectionPlaceholder title="General" description="Select a submenu item." />;
  }
}
