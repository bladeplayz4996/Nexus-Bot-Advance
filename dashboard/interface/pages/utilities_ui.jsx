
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

function AuditLogViewer() {
  const { guild } = useGuild();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get(`/guilds/${guild.guildId}/audit?limit=100`);
      setRows(data.entries ?? []);
    } catch (err) {
      toast.error('Failed to load audit log', err?.message);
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
          Server activity
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Audit logs</h1>
        <p className="text-sm text-slate-400">
          Every dashboard and bot action recorded on this server.
        </p>
      </header>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
          <div>
            <h2 className="font-semibold text-white">Activity history</h2>
            <p className="mt-1 text-xs text-slate-400">Latest 100 recorded entries</p>
          </div>
          <span className="rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
            {rows.length} {rows.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        <CardBody>
          <DataTable
            loading={loading}
            columns={[
              {
                key: 'action',
                header: 'Action',
                render: (r) => (
                  <code className="rounded-md border border-blue-400/15 bg-blue-500/10 px-2 py-1 text-xs text-blue-300">
                    {r.action}
                  </code>
                ),
              },
              {
                key: 'source',
                header: 'Source',
                render: (r) => (
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-300">
                    {r.source}
                  </span>
                ),
              },
              {
                key: 'userId',
                header: 'Actor',
                render: (r) => (
                  <span className="font-mono text-xs text-slate-300">
                    {r.userId ? `<@${r.userId}>` : 'system'}
                  </span>
                ),
              },
              {
                key: 'target',
                header: 'Target',
                render: (r) => r.target ? (
                  <code className="rounded bg-white/[0.05] px-2 py-1 text-xs text-slate-300">
                    {r.target}
                  </code>
                ) : (
                  <span className="text-slate-500">—</span>
                ),
              },
              {
                key: 'createdAt',
                header: 'When',
                render: (r) => (
                  <span className="text-xs text-slate-400">
                    {new Date(r.createdAt).toLocaleString()}
                  </span>
                ),
              },
            ]}
            rows={rows}
            emptyIcon="📋"
            emptyTitle="No audit entries"
          />
        </CardBody>
      </Card>
    </div>
  );
}

export default function UtilitiesPage() {
  const { itemKey } = useParams();

  if (itemKey === 'audit') return <AuditLogViewer />;

  const featureKey = itemKey === 'misc' ? 'misc' : null;
  const schema = featureKey ? FEATURE_SCHEMAS[featureKey] : null;

  if (schema) {
    return <FeatureForm key={featureKey} featureKey={featureKey} schema={schema} />;
  }

  return (
    <SectionPlaceholder
      title="Utilities"
      description="Select a submenu item."
    />
  );
}
