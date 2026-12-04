
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useGuild } from '../layout/app_shell_ui.jsx';
import { useToast } from '../context/toast_context.jsx';
import { api, ApiError } from '../lib/api_client.js';
import Card, { CardBody, CardHeader } from '../shared/card_ui.jsx';
import Button from '../shared/button_ui.jsx';
import { TextInput } from '../shared/form_field_ui.jsx';
import DataTable from '../shared/data_table_ui.jsx';
import Modal from '../shared/modal_ui.jsx';
import { useParams } from 'react-router-dom';

// ────────────────────────────────────────────────────────────
// Custom Commands page
// ────────────────────────────────────────────────────────────

function CustomCommands() {
  const { guild } = useGuild();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get(`/guilds/${guild.guildId}/features/custom_commands`);
      const list = data.config?.commands ?? [];
      setItems(Array.isArray(list) ? list : []);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 404)) {
        toast.error('Failed to load', err?.message ?? 'Unknown error');
      }
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [guild.guildId, toast]);

  useEffect(() => { load(); }, [load]);

  const saveAll = async (nextItems) => {
    setSaving(true);
    try {
      await api.patch(`/guilds/${guild.guildId}/features/custom_commands`, {
        enabled: true,
        config: { commands: nextItems },
      });
      setItems(nextItems);
      setModalOpen(false);
      setEditing(null);
      toast.success('Saved');
    } catch (err) {
      toast.error('Save failed', err?.message ?? 'Unknown error');
    } finally {
      setSaving(false);
    }
  };

  const remove = (idx) => saveAll(items.filter((_, i) => i !== idx));

  return (
    <div className="space-y-6 animate-nx-fade-in">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.7)]" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-400">
              Commands / Custom
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Custom commands
          </h1>
          <p className="text-sm text-slate-400">
            Create custom prefix triggers with personalized server responses.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditing({ name: '', response: '', cooldown: 3 });
            setModalOpen(true);
          }}
        >
          + Add command
        </Button>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/[0.07] bg-[#0d1729] p-4">
          <p className="text-xs font-medium text-slate-400">Total commands</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-white">{items.length}</p>
          <p className="mt-1 text-xs text-slate-500">Custom server triggers</p>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#0d1729] p-4">
          <p className="text-xs font-medium text-slate-400">Command type</p>
          <p className="mt-2 text-lg font-semibold text-cyan-300">Prefix based</p>
          <p className="mt-1 text-xs text-slate-500">Triggered by text commands</p>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#0d1729] p-4">
          <p className="text-xs font-medium text-slate-400">Response format</p>
          <p className="mt-2 text-lg font-semibold text-blue-300">Text / Embed</p>
          <p className="mt-1 text-xs text-slate-500">Discord markdown supported</p>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Your custom commands"
          description="Manage the commands configured for this server."
        />
        <CardBody>
          <DataTable
            loading={loading}
            columns={[
              {
                key: 'name',
                header: 'Command',
                render: (r) => (
                  <code className="rounded-lg border border-blue-400/15 bg-blue-400/[0.08] px-2.5 py-1.5 text-xs font-semibold text-cyan-200">
                    {r.name}
                  </code>
                ),
              },
              {
                key: 'response',
                header: 'Response',
                render: (r) => (
                  <span className="block max-w-xs truncate text-sm text-slate-300">
                    {r.response}
                  </span>
                ),
              },
              {
                key: 'cooldown',
                header: 'Cooldown',
                render: (r) => (
                  <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-slate-300">
                    {r.cooldown ?? 0}s
                  </span>
                ),
              },
              {
                key: 'actions',
                header: '',
                render: (r) => (
                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() => { setEditing(r); setModalOpen(true); }}
                      className="text-xs font-semibold text-cyan-300 transition hover:text-cyan-200"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => remove(items.indexOf(r))}
                      className="text-xs font-semibold text-red-400 transition hover:text-red-300"
                    >
                      Delete
                    </button>
                  </div>
                ),
              },
            ]}
            rows={items}
            emptyIcon="⌘"
            emptyTitle="No custom commands"
            emptyDescription="Add your first command to give this server its own prefix triggers."
          />
        </CardBody>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditing(null); }}
        title={editing && items.includes(editing) ? 'Edit command' : 'Add command'}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => { setModalOpen(false); setEditing(null); }}
            >
              Cancel
            </Button>
            <Button
              loading={saving}
              onClick={() => {
                if (!editing?.name?.trim()) {
                  toast.error('Name is required');
                  return;
                }
                const existingIdx = items.findIndex((c) => c === editing);
                const next = existingIdx >= 0
                  ? items.map((c, i) => i === existingIdx ? editing : c)
                  : [...items, editing];
                saveAll(next);
              }}
            >
              Save
            </Button>
          </>
        }
      >
        {editing && (
          <div className="space-y-5">
            <div className="rounded-xl border border-blue-400/15 bg-blue-400/[0.05] p-3">
              <p className="text-xs leading-relaxed text-slate-300">
                Configure the trigger name, response content and cooldown for this command.
              </p>
            </div>

            <TextInput
              label="Command name"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value.toLowerCase() })}
              maxLength={32}
            />

            <TextInput
              label="Response"
              value={editing.response}
              onChange={(e) => setEditing({ ...editing, response: e.target.value })}
              maxLength={2000}
              help="Supports Discord markdown and {variables}."
            />

            <TextInput
              label="Cooldown (seconds)"
              type="number"
              value={editing.cooldown ?? 3}
              onChange={(e) => setEditing({ ...editing, cooldown: Number(e.target.value) || 0 })}
              min={0}
              max={3600}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Slash Commands page — per-command toggles
// ────────────────────────────────────────────────────────────

function SlashCommands() {
  const { guild } = useGuild();
  const toast = useToast();
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get(`/guilds/${guild.guildId}/commands`);
      setSettings(data.commandSettings ?? {});
    } catch (err) {
      toast.error('Failed to load', err?.message ?? 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [guild.guildId, toast]);

  useEffect(() => { load(); }, [load]);

  const toggle = async (name) => {
    const current = settings[name] ?? {};
    const next = { ...current, enabled: current.enabled === false ? true : false };
    setSavingKey(name);
    try {
      await api.patch(`/guilds/${guild.guildId}/commands/${name}`, { enabled: next.enabled });
      setSettings((s) => ({ ...s, [name]: next }));
      toast.success(`${name} ${next.enabled ? 'enabled' : 'disabled'}`);
    } catch (err) {
      toast.error('Save failed', err?.message ?? 'Unknown error');
    } finally {
      setSavingKey(null);
    }
  };

  const setCooldown = async (name, seconds) => {
    setSavingKey(name);
    try {
      await api.patch(`/guilds/${guild.guildId}/commands/${name}`, { cooldown: seconds * 1000 });
      setSettings((s) => ({ ...s, [name]: { ...(s[name] ?? {}), cooldown: seconds * 1000 } }));
      toast.success(`${name} cooldown saved`);
    } catch (err) {
      toast.error('Save failed', err?.message ?? 'Unknown error');
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-6 animate-nx-fade-in">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.7)]" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-400">
            Commands / Built-in
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Slash commands
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-400">
          Enable or disable commands per server and configure custom cooldowns.
          Owners and admins bypass disabled commands.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.07] bg-[#0d1729] p-4">
          <p className="text-xs font-medium text-slate-400">Available commands</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-white">
            {BUILT_IN_COMMANDS.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Built into Nexus</p>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#0d1729] p-4">
          <p className="text-xs font-medium text-slate-400">Configuration scope</p>
          <p className="mt-2 text-lg font-semibold text-cyan-300">This server</p>
          <p className="mt-1 text-xs text-slate-500">Individual command controls</p>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Command manager"
          description="Manage the built-in Nexus commands and their server-specific settings."
        />
        <CardBody>
          <DataTable
            loading={loading}
            columns={[
              {
                key: 'name',
                header: 'Command',
                render: (r) => (
                  <code className="rounded-lg border border-blue-400/15 bg-blue-400/[0.08] px-2.5 py-1.5 text-xs font-semibold text-cyan-200">
                    /{r.name}
                  </code>
                ),
              },
              {
                key: 'enabled',
                header: 'Status',
                render: (r) => {
                  const enabled = settings[r.name]?.enabled !== false;
                  return (
                    <button
                      onClick={() => toggle(r.name)}
                      disabled={savingKey === r.name}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-50 ${
                        enabled
                          ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/15'
                          : 'border-slate-500/20 bg-slate-500/10 text-slate-400 hover:bg-slate-500/15'
                      }`}
                    >
                      {savingKey === r.name ? 'Saving…' : enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  );
                },
              },
              {
                key: 'cooldown',
                header: 'Cooldown',
                render: (r) => {
                  const cd = Math.round((settings[r.name]?.cooldown ?? 0) / 1000);
                  return (
                    <input
                      type="number"
                      min={0}
                      max={3600}
                      value={cd}
                      onChange={(e) => setCooldown(r.name, Number(e.target.value) || 0)}
                      className="w-20 rounded-lg border border-white/10 bg-[#0a1221] px-3 py-2 text-xs font-medium text-white outline-none transition focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/10"
                    />
                  );
                },
              },
            ]}
            rows={BUILT_IN_COMMANDS.map((name) => ({ name }))}
            emptyIcon="⌘"
            emptyTitle="No commands"
          />
        </CardBody>
      </Card>
    </div>
  );
}

// Static list of built-in commands (dashboard-only; the bot registers these)
const BUILT_IN_COMMANDS = [
  'ping', 'help', 'customcmd', 'commands', 'ban', 'unban', 'softban', 'kick',
  'timeout', 'unmute', 'warn', 'warnings', 'clearwarns', 'case', 'purge',
  'slowmode', 'lock', 'unlock', 'balance', 'deposit', 'withdraw', 'work',
  'daily', 'crime', 'hunt', 'fish', 'rob', 'give', 'slots', 'flip', 'bet',
  'baltop', 'shop', 'buy', 'inventory', 'use', 'credit', 'debit', 'rank',
  'leaderboard', 'rankcard', 'addxp', 'removexp', 'setlevel', 'resetxp',
  'dog', 'cat', 'fox', 'panda', 'bird', 'meme', 'joke', 'roast', 'compliment',
  'color', 'colorrole', 'colorgrid', 'tictactoe', 'connect4', 'rps', 'wordguess',
  'trivia', '8ball', 'td', 'autorole', 'persistentrole', 'tagrole', 'faction',
  'reactionrole', 'temprole', 'userinfo', 'serverinfo', 'avatar', 'banner',
  'roleinfo', 'afk', 'roll', 'coinflip', 'pickteam', 'auditlog', 'socialfeed',
  'statschannel', 'security', 'quarantine', 'backup', 'permit',
];

// ────────────────────────────────────────────────────────────
// Page dispatch
// ────────────────────────────────────────────────────────────

export default function CommandsPage() {
  const { itemKey } = useParams();
  if (itemKey === 'custom') return <CustomCommands />;
  if (itemKey === 'slash') return <SlashCommands />;
  return <CustomCommands />;
}
