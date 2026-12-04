
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useGuild } from '../layout/app_shell_ui.jsx';
import { useToast } from '../context/toast_context.jsx';
import { api } from '../lib/api_client.js';
import FeatureForm from '../shared/feature_form_ui.jsx';
import SectionPlaceholder from '../shared/section_placeholder_ui.jsx';
import DataTable from '../shared/data_table_ui.jsx';
import Card, { CardBody } from '../shared/card_ui.jsx';
import { FEATURE_SCHEMAS } from '../lib/feature_schemas.js';

const MAP = {
  'auto-nicks': 'moderation',
  'anti-nuke': 'anti_nuke',
  'backups': 'backups',
  'anti-raid': 'anti_raid',
  'verification': 'verification',
  'automod': 'automod',
  'permits': 'moderation',
  'honeypot': 'honeypot',
  'moderation': 'moderation',
  'warnings': 'warnings',
  'cases': 'moderation',
  'logs': 'logs',
  'auto-purge': 'auto_purge',
  'slowmode': 'moderation',
};

function CasesView() {
  const { guild } = useGuild();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get(`/guilds/${guild.guildId}/moderation/cases?limit=100`);
      setRows(data.cases ?? []);
    } catch (err) {
      toast.error('Failed to load cases', err?.message);
    } finally {
      setLoading(false);
    }
  }, [guild.guildId, toast]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5 animate-nx-fade-in">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
          Moderation center
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Moderation cases</h1>
        <p className="text-sm text-slate-400">
          Review all recorded moderation actions across your server.
        </p>
      </header>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
          <div>
            <h2 className="font-semibold text-white">Case history</h2>
            <p className="mt-1 text-xs text-slate-400">Latest 100 recorded cases</p>
          </div>
          <span className="rounded-full border border-blue-400/20 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-300">
            {rows.length} {rows.length === 1 ? 'case' : 'cases'}
          </span>
        </div>
        <CardBody>
          <DataTable
            loading={loading}
            columns={[
              { key: 'caseId', header: 'Case', render: (r) => <span className="font-semibold text-blue-300">#{r.caseId}</span> },
              { key: 'type', header: 'Type', render: (r) => <span className="inline-flex rounded-md border border-blue-400/20 bg-blue-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-300">{r.type}</span> },
              { key: 'targetId', header: 'Target', render: (r) => <span className="font-mono text-xs text-slate-300">{`<@${r.targetId}>`}</span> },
              { key: 'moderatorId', header: 'Moderator', render: (r) => <span className="font-mono text-xs text-slate-300">{`<@${r.moderatorId}>`}</span> },
              { key: 'reason', header: 'Reason', render: (r) => <span className="block max-w-xs truncate text-xs text-slate-400">{r.reason ?? '—'}</span> },
              { key: 'createdAt', header: 'When', render: (r) => <span className="text-xs text-slate-400">{new Date(r.createdAt).toLocaleString()}</span> },
            ]}
            rows={rows}
            emptyIcon="📂"
            emptyTitle="No cases yet"
            emptyDescription="Moderation actions taken by the bot will appear here."
          />
        </CardBody>
      </Card>
    </div>
  );
}

function WarningsView() {
  const { guild } = useGuild();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get(`/guilds/${guild.guildId}/moderation/warnings?limit=100`);
      setRows(data.warnings ?? []);
    } catch (err) {
      toast.error('Failed to load warnings', err?.message);
    } finally {
      setLoading(false);
    }
  }, [guild.guildId, toast]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5 animate-nx-fade-in">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
          Moderation center
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Warnings</h1>
        <p className="text-sm text-slate-400">
          Review active warnings issued to server members.
        </p>
      </header>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
          <div>
            <h2 className="font-semibold text-white">Warning records</h2>
            <p className="mt-1 text-xs text-slate-400">Latest 100 warning records</p>
          </div>
          <span className="rounded-full border border-amber-400/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            {rows.length} {rows.length === 1 ? 'warning' : 'warnings'}
          </span>
        </div>
        <CardBody>
          <DataTable
            loading={loading}
            columns={[
              { key: 'caseId', header: 'Case', render: (r) => <span className="font-semibold text-blue-300">#{r.caseId}</span> },
              { key: 'targetId', header: 'Member', render: (r) => <span className="font-mono text-xs text-slate-300">{`<@${r.targetId}>`}</span> },
              { key: 'moderatorId', header: 'Moderator', render: (r) => <span className="font-mono text-xs text-slate-300">{`<@${r.moderatorId}>`}</span> },
              { key: 'reason', header: 'Reason', render: (r) => <span className="block max-w-xs truncate text-xs text-slate-400">{r.reason ?? '—'}</span> },
              { key: 'createdAt', header: 'When', render: (r) => <span className="text-xs text-slate-400">{new Date(r.createdAt).toLocaleString()}</span> },
            ]}
            rows={rows}
            emptyIcon="⚠️"
            emptyTitle="No warnings"
          />
        </CardBody>
      </Card>
    </div>
  );
}

export default function ModerationPage() {
  const { itemKey } = useParams();

  if (itemKey === 'cases') return <CasesView />;
  if (itemKey === 'warnings') return <WarningsView />;

  const featureKey = MAP[itemKey];
  const schema = featureKey ? FEATURE_SCHEMAS[featureKey] : null;

  if (schema) {
    return <FeatureForm key={featureKey} featureKey={featureKey} schema={schema} />;
  }

  return (
    <SectionPlaceholder
      title="Moderation"
      description="Select a submenu item."
    />
  );
}
