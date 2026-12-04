
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Outlet, useNavigate, useParams } from 'react-router-dom';
import Topbar from './topbar_ui.jsx';
import SidebarNav from './sidebar_nav_ui.jsx';
import { useSession } from '../context/session_context.jsx';
import { useToast } from '../context/toast_context.jsx';
import { api, ApiError } from '../lib/api_client.js';
import LoadingScreen from '../shared/loading_ui.jsx';
import EmptyState from '../shared/empty_state_ui.jsx';

const GuildCtx = createContext(null);

export function useGuild() {
  const ctx = useContext(GuildCtx);

  if (!ctx) {
    throw new Error('useGuild must be used inside AppShell');
  }

  return ctx;
}

export default function AppShell() {
  const { guildId } = useParams();
  const navigate = useNavigate();
  const { guilds } = useSession();
  const toast = useToast();

  const [mobileOpen, setMobileOpen] = useState(false);

  const [desktopCollapsed, setDesktopCollapsed] = useState(() => {
    try {
      return localStorage.getItem('nexus.sidebar.collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const [guild, setGuild] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadGuild = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    try {
      const data = await api.get(`/guilds/${guildId}`);
      setGuild(data);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 404) {
          setLoadError({
            kind: 'not_found',
            message: 'This server could not be found.',
          });
        } else if (err.status === 403) {
          setLoadError({
            kind: 'forbidden',
            message: 'You do not have permission to manage this server.',
          });
        } else if (err.status === 409) {
          setLoadError({
            kind: 'bot_missing',
            message: 'Nexus is not in this server. Reinvite the bot to continue.',
          });
        } else {
          setLoadError({
            kind: 'error',
            message: err.message,
          });
        }
      } else {
        setLoadError({
          kind: 'error',
          message: err?.message ?? 'Failed to load server.',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [guildId]);

  useEffect(() => {
    loadGuild();
  }, [loadGuild]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'nexus.sidebar.collapsed',
        String(desktopCollapsed),
      );
    } catch {
      /* ignore */
    }
  }, [desktopCollapsed]);

  const closeMobile = useCallback(() => {
    setMobileOpen(false);
  }, []);

  const guildMeta = useMemo(
    () =>
      guilds.find((g) => g.id === guildId) ??
      (guild
        ? {
            id: guild.guildId,
            name: guild.name,
            icon: null,
          }
        : null),
    [guilds, guildId, guild],
  );

  const reloadGuild = useCallback(async () => {
    try {
      const data = await api.get(`/guilds/${guildId}`);
      setGuild(data);
    } catch (err) {
      toast.error('Reload failed', err?.message ?? 'Unknown error');
    }
  }, [guildId, toast]);

  if (loading) {
    return <LoadingScreen />;
  }

  if (loadError) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080f1e] p-6 text-white">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-600/[0.08] blur-[100px]" />
          <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-cyan-500/[0.06] blur-[100px]" />
        </div>

        <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#101a2b]/90 p-6 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/20 bg-gradient-to-br from-blue-500 to-cyan-400 text-lg font-extrabold text-white shadow-lg shadow-blue-950/30">
              N
            </div>

            <div>
              <div className="text-sm font-bold text-white">Nexus</div>
              <div className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">
                Dashboard
              </div>
            </div>
          </div>

          <EmptyState
            icon={
              loadError.kind === 'forbidden'
                ? '🔒'
                : loadError.kind === 'bot_missing'
                  ? '🤖'
                  : '⚠️'
            }
            title={
              loadError.kind === 'forbidden'
                ? 'Access denied'
                : loadError.kind === 'bot_missing'
                  ? 'Nexus is not in this server'
                  : loadError.kind === 'not_found'
                    ? 'Server not found'
                    : 'Something went wrong'
            }
            description={loadError.message}
            action={
              <button
                type="button"
                onClick={() => navigate('/guilds')}
                className="rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/30 transition-all hover:brightness-110 active:scale-[0.98]"
              >
                Back to server list
              </button>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <GuildCtx.Provider
      value={{
        guild,
        guildMeta,
        reload: reloadGuild,
      }}
    >
      <div className="relative flex min-h-screen overflow-hidden bg-[#080f1e] text-slate-100">
        {/* Background atmosphere */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute -right-40 -top-40 h-[480px] w-[480px] rounded-full bg-blue-600/[0.035] blur-[120px]" />
          <div className="absolute -bottom-48 left-1/3 h-[400px] w-[400px] rounded-full bg-cyan-500/[0.025] blur-[120px]" />
        </div>

        {/* Sidebar */}
        <SidebarNav
          guildId={guildId}
          mobileOpen={mobileOpen}
          onMobileClose={closeMobile}
          desktopCollapsed={desktopCollapsed}
          onToggleDesktop={() => setDesktopCollapsed((v) => !v)}
        />

        {/* Main dashboard */}
        <div className="relative z-10 flex min-h-screen min-w-0 flex-1 flex-col">
          <Topbar
            guild={guild}
            guildMeta={guildMeta}
            onOpenMobile={() => setMobileOpen(true)}
            onToggleDesktop={() => setDesktopCollapsed((v) => !v)}
            desktopCollapsed={desktopCollapsed}
          />

          <main className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 animate-nx-fade-in">
            <div className="mx-auto w-full max-w-[1600px]">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </GuildCtx.Provider>
  );
}
