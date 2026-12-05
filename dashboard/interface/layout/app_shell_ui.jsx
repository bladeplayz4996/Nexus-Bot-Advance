import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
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
  if (!ctx) throw new Error('useGuild must be used inside AppShell');
  return ctx;
}

const FOCUS_REFRESH_THROTTLE_MS = 30_000;

export default function AppShell() {
  const { guildId } = useParams();
  const navigate = useNavigate();
  const { guilds, refreshGuilds } = useSession();
  const toast = useToast();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(() => {
    try { return localStorage.getItem('nexus.sidebar.collapsed') === 'true'; } catch { return false; }
  });

  const [guild, setGuild] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [loading, setLoading] = useState(true);
  const lastFocusRefresh = useRef(0);

  const loadGuild = useCallback(async ({ silent = false } = {}) => {
    if (!silent) { setLoading(true); setLoadError(null); }
    try {
      const data = await api.get(`/guilds/${guildId}`);
      setGuild(data);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 404) {
          setLoadError({
            kind: 'not_found',
            message: err.message || 'This server could not be found.',
            needsBot: true,
          });
        } else if (err.status === 403) {
          setLoadError({ kind: 'forbidden', message: 'You do not have permission to manage this server.' });
        } else if (err.status === 409) {
          setLoadError({ kind: 'bot_missing', message: 'Nexus is not in this server. Reinvite the bot to continue.' });
        } else {
          setLoadError({ kind: 'error', message: err.message });
        }
      } else {
        setLoadError({ kind: 'error', message: err?.message ?? 'Failed to load server.' });
      }
      if (silent) throw err;
    } finally {
      if (!silent) setLoading(false);
    }
  }, [guildId]);

  useEffect(() => { loadGuild(); }, [loadGuild]);

  useEffect(() => {
    try { localStorage.setItem('nexus.sidebar.collapsed', String(desktopCollapsed)); } catch { /* ignore */ }
  }, [desktopCollapsed]);

  // ── Refresh on tab focus (cross-tab sync) ───────────────
  useEffect(() => {
    const onFocus = () => {
      if (Date.now() - lastFocusRefresh.current < FOCUS_REFRESH_THROTTLE_MS) return;
      lastFocusRefresh.current = Date.now();
      if (!loadError) loadGuild({ silent: true }).catch(() => {});
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadGuild, loadError]);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  const guildMeta = useMemo(
    () => guilds.find((g) => g.id === guildId) ?? (guild ? { id: guild.guildId, name: guild.name, icon: null } : null),
    [guilds, guildId, guild],
  );

  const reload = useCallback(async () => {
    try {
      const data = await api.get(`/guilds/${guildId}`);
      setGuild(data);
      await refreshGuilds();
    } catch (err) {
      toast.error('Reload failed', err?.message ?? 'Unknown error');
      throw err;
    }
  }, [guildId, refreshGuilds, toast]);

  if (loading) return <LoadingScreen />;

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <EmptyState
            icon={loadError.kind === 'forbidden' ? '🔒' : loadError.kind === 'bot_missing' ? '🤖' : '⚠️'}
            title={
              loadError.kind === 'forbidden' ? 'Access denied'
                : loadError.kind === 'bot_missing' ? 'Nexus is not in this server'
                : loadError.kind === 'not_found' ? 'Server not yet synchronized'
                : 'Something went wrong'
            }
            description={loadError.message}
            action={
              <div className="flex gap-2 justify-center">
                <button
                  type="button"
                  onClick={() => navigate('/guilds')}
                  className="rounded-md border border-surface-400 px-4 py-2 text-sm font-medium text-surface-100 hover:bg-surface-200"
                >
                  Back to servers
                </button>
                <button
                  type="button"
                  onClick={() => loadGuild()}
                  className="rounded-md bg-nexus-600 px-4 py-2 text-sm font-medium text-white hover:bg-nexus-500"
                >
                  Retry
                </button>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <GuildCtx.Provider value={{ guild, guildMeta, reload }}>
      <div className="min-h-screen bg-surface-0 text-surface-50 flex">
        <SidebarNav
          guildId={guildId}
          mobileOpen={mobileOpen}
          onMobileClose={closeMobile}
          desktopCollapsed={desktopCollapsed}
          onToggleDesktop={() => setDesktopCollapsed((v) => !v)}
        />
        <div className="flex-1 min-w-0 flex flex-col">
          <Topbar
            guild={guild}
            guildMeta={guildMeta}
            onOpenMobile={() => setMobileOpen(true)}
            onToggleDesktop={() => setDesktopCollapsed((v) => !v)}
            desktopCollapsed={desktopCollapsed}
          />
          <main className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6 lg:p-8 animate-nx-fade-in">
            <Outlet />
          </main>
        </div>
      </div>
    </GuildCtx.Provider>
  );
}
