
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useGuild } from '../layout/app_shell_ui.jsx';
import { useToast } from '../context/toast_context.jsx';
import { api } from '../lib/api_client.js';
import FeatureForm from '../shared/feature_form_ui.jsx';
import SectionPlaceholder from '../shared/section_placeholder_ui.jsx';
import DataTable from '../shared/data_table_ui.jsx';
import Card, { CardBody, CardHeader } from '../shared/card_ui.jsx';
import Button from '../shared/button_ui.jsx';
import { TextInput } from '../shared/form_field_ui.jsx';
import Modal from '../shared/modal_ui.jsx';
import { FEATURE_SCHEMAS } from '../lib/feature_schemas.js';

// ────────────────────────────────────────────────────────────
// Shop CRUD
// ────────────────────────────────────────────────────────────

function ShopPage() {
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
      const data = await api.get(`/guilds/${guild.guildId}/shop`);
      setItems(data.items ?? []);
    } catch (err) {
      toast.error('Failed to load shop', err?.message);
    } finally {
      setLoading(false);
    }
  }, [guild.guildId, toast]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!editing?.name?.trim()) { toast.error('Name required'); return; }
    if (!Number.isFinite(editing.price) || editing.price < 0) { toast.error('Valid price required'); return; }
    setSaving(true);
    try {
      if (editing._id) {
        await api.patch(`/guilds/${guild.guildId}/shop/${editing._id}`, {
          name: editing.name,
          price: editing.price,
          description: editing.description ?? '',
          stock: editing.stock ?? null,
          roleId: editing.roleId ?? null,
          type: editing.roleId ? 'role' : 'custom',
        });
      } else {
        await api.post(`/guilds/${guild.guildId}/shop`, {
          name: editing.name,
          price: editing.price,
          description: editing.description ?? '',
          stock: editing.stock ?? null,
          roleId: editing.roleId ?? null,
          type: editing.roleId ? 'role' : 'custom',
        });
      }
      await load();
      setModalOpen(false);
      setEditing(null);
      toast.success('Shop item saved');
    } catch (err) {
      toast.error('Save failed', err?.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete "${item.name}"?`)) return;
    try {
      await api.delete(`/guilds/${guild.guildId}/shop/${item._id}`);
      await load();
      toast.success('Deleted');
    } catch (err) {
      toast.error('Delete failed', err?.message);
    }
  };

  return (
    <div className="space-y-6 animate-nx-fade-in">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.7)]" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-400">
              Economy / Marketplace
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Shop & role picker
          </h1>
          <p className="text-sm text-slate-400">
            Manage purchasable items, prices, stock and role rewards.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditing({ name: '', price: 100, description: '', stock: null, roleId: null });
            setModalOpen(true);
          }}
        >
          + Add item
        </Button>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/[0.07] bg-[#0d1729] p-4">
          <p className="text-xs font-medium text-slate-400">Shop inventory</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-white">{items.length}</p>
          <p className="mt-1 text-xs text-slate-500">Configured items</p>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#0d1729] p-4">
          <p className="text-xs font-medium text-slate-400">Reward types</p>
          <p className="mt-2 text-lg font-semibold text-cyan-300">Items & roles</p>
          <p className="mt-1 text-xs text-slate-500">Custom and role rewards</p>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#0d1729] p-4">
          <p className="text-xs font-medium text-slate-400">Currency</p>
          <p className="mt-2 text-lg font-semibold text-blue-300">Server coins</p>
          <p className="mt-1 text-xs text-slate-500">Member economy balance</p>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Shop inventory"
          description="Create, edit and remove items available to your server members."
        />
        <CardBody>
          <DataTable
            loading={loading}
            columns={[
              {
                key: 'name',
                header: 'Item',
                render: (r) => (
                  <span className="font-medium text-white">{r.name}</span>
                ),
              },
              {
                key: 'price',
                header: 'Price',
                render: (r) => (
                  <span className="rounded-lg border border-amber-400/15 bg-amber-400/[0.06] px-2.5 py-1.5 text-xs font-semibold text-amber-300">
                    🪙 {r.price}
                  </span>
                ),
              },
              {
                key: 'type',
                header: 'Type',
                render: (r) => (
                  <span className="text-xs font-medium text-slate-300">
                    {r.type === 'role' ? '🏷️ Role' : '📦 Item'}
                  </span>
                ),
              },
              {
                key: 'stock',
                header: 'Stock',
                render: (r) => (
                  <span className="text-sm text-slate-300">
                    {r.stock === null ? '∞ Unlimited' : r.stock}
                  </span>
                ),
              },
              {
                key: 'enabled',
                header: 'Status',
                render: (r) => (
                  <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    r.enabled === false
                      ? 'border-red-400/20 bg-red-400/10 text-red-300'
                      : 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300'
                  }`}>
                    {r.enabled === false ? 'Disabled' : 'Enabled'}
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
                      onClick={() => remove(r)}
                      className="text-xs font-semibold text-red-400 transition hover:text-red-300"
                    >
                      Delete
                    </button>
                  </div>
                ),
              },
            ]}
            rows={items}
            emptyIcon="🛒"
            emptyTitle="Shop is empty"
            emptyDescription="Add your first item to give members something to spend their coins on."
          />
        </CardBody>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditing(null); }}
        title={editing?._id ? 'Edit item' : 'Add item'}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => { setModalOpen(false); setEditing(null); }}
            >
              Cancel
            </Button>
            <Button loading={saving} onClick={save}>Save</Button>
          </>
        }
      >
        {editing && (
          <div className="space-y-5">
            <div className="rounded-xl border border-blue-400/15 bg-blue-400/[0.05] p-3">
              <p className="text-xs leading-relaxed text-slate-300">
                Configure the item details and the number of coins members need to purchase it.
              </p>
            </div>

            <TextInput
              label="Item name"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              maxLength={80}
            />

            <TextInput
              label="Price"
              type="number"
              value={editing.price}
              onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) || 0 })}
              min={0}
            />

            <TextInput
              label="Description"
              value={editing.description ?? ''}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              maxLength={500}
            />

            <TextInput
              label="Stock (leave blank for unlimited)"
              type="number"
              value={editing.stock ?? ''}
              onChange={(e) => setEditing({ ...editing, stock: e.target.value === '' ? null : Number(e.target.value) })}
              min={0}
            />

            <TextInput
              label="Role ID (optional — makes this a role item)"
              value={editing.roleId ?? ''}
              onChange={(e) => setEditing({ ...editing, roleId: e.target.value.trim() || null })}
              maxLength={20}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Members list
// ────────────────────────────────────────────────────────────

function MembersPage() {
  const { guild } = useGuild();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get(`/guilds/${guild.guildId}/economy/members?page=${page}&limit=50`);
      setRows(data.members ?? []);
    } catch (err) {
      toast.error('Failed to load members', err?.message);
    } finally {
      setLoading(false);
    }
  }, [guild.guildId, page, toast]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6 animate-nx-fade-in">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.7)]" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-400">
            Economy / Members
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Member economy
        </h1>
        <p className="text-sm text-slate-400">
          View member wallets, bank balances and total economy holdings.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.07] bg-[#0d1729] p-4">
          <p className="text-xs font-medium text-slate-400">Members on this page</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-white">{rows.length}</p>
          <p className="mt-1 text-xs text-slate-500">Maximum 50 records per page</p>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#0d1729] p-4">
          <p className="text-xs font-medium text-slate-400">Current page</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-cyan-300">{page}</p>
          <p className="mt-1 text-xs text-slate-500">Member economy records</p>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Member balances"
          description="Wallet and bank balances for members using the server economy."
        />
        <CardBody>
          <DataTable
            loading={loading}
            columns={[
              {
                key: 'userId',
                header: 'Member',
                render: (r) => (
                  <span className="font-mono text-xs text-slate-300">
                    {`<@${r.userId}>`}
                  </span>
                ),
              },
              {
                key: 'wallet',
                header: 'Wallet',
                render: (r) => (
                  <span className="font-semibold text-amber-300">🪙 {r.wallet}</span>
                ),
              },
              {
                key: 'bank',
                header: 'Bank',
                render: (r) => (
                  <span className="font-semibold text-cyan-300">🪙 {r.bank}</span>
                ),
              },
              {
                key: 'total',
                header: 'Total balance',
                render: (r) => (
                  <span className="font-bold text-white">🪙 {r.total}</span>
                ),
              },
            ]}
            rows={rows}
            emptyIcon="👥"
            emptyTitle="No members yet"
            emptyDescription="Once members interact with the economy, their balances will appear here."
          />

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              ← Previous
            </Button>

            <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-300">
              Page {page}
            </span>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              disabled={rows.length < 50}
            >
              Next →
            </Button>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Dispatch
// ────────────────────────────────────────────────────────────

const MAP = {
  'master': 'economy',
  'earning': 'economy_earning',
  'shop': null,
  'members': null,
};

export default function EconomyPage() {
  const { itemKey } = useParams();

  if (itemKey === 'shop') return <ShopPage />;
  if (itemKey === 'members') return <MembersPage />;

  const featureKey = MAP[itemKey];
  const schema = featureKey ? FEATURE_SCHEMAS[featureKey] : null;
  if (schema) return <FeatureForm key={featureKey} featureKey={featureKey} schema={schema} />;

  return <SectionPlaceholder title="Economy Engine" description="Select a submenu item." />;
}
