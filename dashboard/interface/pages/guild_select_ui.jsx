
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../context/session_context.jsx';
import { useToast } from '../context/toast_context.jsx';
import Button from '../shared/button_ui.jsx';
import Card from '../shared/card_ui.jsx';
import EmptyState from '../shared/empty_state_ui.jsx';
import LoadingScreen from '../shared/loading_ui.jsx';

function GuildAvatar({ guild, size = 64 }) {
  const initial = (guild?.name ?? '?').charAt(0).toUpperCase();

  if (guild?.icon) {
    const url = `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=${size * 2}`;
    return (
      <img
        src={url}
        alt=""
        className="rounded-xl object-cover ring-1 ring-white/10 shadow-lg"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className="flex items-center justify-center rounded-xl border border-blue-400/20 bg-gradient-to-br from-blue-500/30 via-[#174b88] to-[#101d36] text-xl font-bold text-white shadow-lg shadow-blue-950/30"
      style={{ width: size, height: size }}
    >
      {initial}
    </div>
  );
}

export default function GuildSelectPage() {
  const navigate = useNavigate();
  const { guilds, refreshGuilds, logout, user } = useSession();
  const toast = useToast();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    refreshGuilds();
  }, [refreshGuilds]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshGuilds();
      toast.success('Server list refreshed');
    } catch (err) {
      toast.error('Refresh failed', err?.message ?? 'Unknown error');
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#080f1d] text-slate-100">
      {/* Ambient background */}
      <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-600/[0.08] blur-3xl" />
      <div className="pointer-events-none absolute -right-40 top-40 h-96 w-96 rounded-full bg-cyan-500/[0.06] blur-3xl" />

      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0b1425]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/25 bg-gradient-to-br from-blue-500 to-blue-700 text-lg font-black text-white shadow-lg shadow-blue-950/40">
              N
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold tracking-wide text-white">Nexus</div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-400">
                Control Panel
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Signed in as
              </div>
              <div className="max-w-40 truncate text-xs font-semibold text-slate-200">
                {user?.username}
              </div>
            </div>

            <div className="hidden h-8 w-px bg-white/10 sm:block" />

            <Button
              variant="secondary"
              size="sm"
              onClick={handleRefresh}
              loading={refreshing}
            >
              ↻ <span className="ml-1">Refresh</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
            >
              Log out
            </Button>
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 sm:pt-10 lg:px-8">
        <section className="mb-8 overflow-hidden rounded-2xl border border-blue-400/15 bg-gradient-to-br from-[#122441] via-[#0e1b31] to-[#0b1527] p-5 shadow-2xl shadow-black/10 sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.07] px-3 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300">
                  Server management
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Select a server
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                Choose a Discord server to open its Nexus dashboard and manage its settings.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-3 rounded-xl border border-white/[0.07] bg-black/20 px-4 py-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/15 text-lg text-blue-300">
                ◈
              </div>
              <div>
                <div className="text-xl font-bold tabular-nums text-white">
                  {guilds.length}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Available servers
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">Your servers</h2>
            <p className="mt-1 text-xs text-slate-500">
              Servers where Nexus is installed and you have permission to manage.
            </p>
          </div>

          <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {guilds.length} {guilds.length === 1 ? 'server' : 'servers'}
          </span>
        </div>

        {guilds.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.07] bg-[#0d182a] p-5 sm:p-8">
            <EmptyState
              icon="🤖"
              title="No servers available"
              description="Nexus is not installed on any server you can manage, or you lack permission on the ones it's in."
              action={
                <Button onClick={handleRefresh} loading={refreshing}>
                  Refresh list
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {guilds.map((g) => (
              <Card
                key={g.id}
                padded={false}
                className="group overflow-hidden border border-white/[0.07] bg-[#101b2d] transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400/40 hover:bg-[#142239] hover:shadow-xl hover:shadow-blue-950/20"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/g/${g.id}/general/main`)}
                  className="flex w-full items-center gap-4 p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400 sm:p-5"
                >
                  <div className="relative shrink-0">
                    <GuildAvatar guild={g} />
                    <span className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-[#101b2d] bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.35)]" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-white transition-colors group-hover:text-cyan-200">
                      {g.name}
                    </div>

                    <div className="mt-1 truncate font-mono text-[10px] text-slate-500">
                      {g.id}
                    </div>

                    <div className="mt-2 flex items-center gap-1.5">
                      <span className="text-xs">
                        {g.owner ? '👑' : g.accessMode === 'roles' ? '🎭' : '🛡️'}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">
                        {g.owner ? 'Owner' : g.accessMode === 'roles' ? 'Role-access' : 'Admin'}
                      </span>
                    </div>
                  </div>

                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-slate-500 transition-all group-hover:border-blue-400/25 group-hover:bg-blue-500/10 group-hover:text-cyan-300">
                    →
                  </div>
                </button>
              </Card>
            ))}
          </div>
        )}

        <footer className="mt-10 border-t border-white/[0.06] pt-5 text-center">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-600">
            Nexus • Community Management • Utility • Fun
          </p>
        </footer>
      </main>
    </div>
  );
}
