
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useSession } from '../context/session_context.jsx';
import { useChanges } from '../context/changes_context.jsx';
import { getItemMeta } from '../lib/nav_config.js';

function GuildAvatar({ guild, size = 28 }) {
  const initial = (guild?.name ?? '?').charAt(0).toUpperCase();

  if (guild?.icon) {
    const url = `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=64`;

    return (
      <img
        src={url}
        alt=""
        className="rounded-xl border border-white/10 object-cover"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className="flex items-center justify-center rounded-xl border border-blue-300/20 bg-gradient-to-br from-blue-500 to-cyan-400 text-xs font-bold text-white shadow-md shadow-blue-950/30"
      style={{ width: size, height: size }}
    >
      {initial}
    </div>
  );
}

export default function Topbar({
  guild,
  guildMeta,
  onOpenMobile,
  onToggleDesktop,
  desktopCollapsed,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { guildId } = useParams();
  const { user, guilds, logout } = useSession();
  const { dirty, saveAll, discardAll, saving } = useChanges();

  const [serverMenuOpen, setServerMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const serverRef = useRef(null);
  const userRef = useRef(null);

  useEffect(() => {
    function onClick(e) {
      if (serverRef.current && !serverRef.current.contains(e.target)) {
        setServerMenuOpen(false);
      }

      if (userRef.current && !userRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const [, sectionKey, itemKey] =
    location.pathname.match(/^\/g\/[^/]+\/([^/]+)\/([^/]+)/) ?? [];

  const meta = getItemMeta(sectionKey, itemKey);
  const breadcrumb = meta
    ? `${meta.section.label} / ${meta.item.label}`
    : 'Nexus Dashboard';

  const onSave = async () => {
    try {
      await saveAll();
    } catch {
      /* toast handled by pages */
    }
  };

  return (
    <header className="relative z-20 flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.07] bg-[#0b1220]/95 px-3 text-white shadow-lg shadow-black/10 backdrop-blur-xl md:px-6">
      {/* Subtle top accent */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/30 to-transparent" />

      {/* Navigation controls */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenMobile}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-slate-300 transition-all hover:border-blue-400/30 hover:bg-blue-400/10 hover:text-cyan-300 md:hidden"
          title="Open navigation"
          aria-label="Open navigation"
        >
          ☰
        </button>

        <button
          type="button"
          onClick={onToggleDesktop}
          className="hidden h-9 w-9 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-slate-300 transition-all hover:border-blue-400/30 hover:bg-blue-400/10 hover:text-cyan-300 md:flex"
          title={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          ☰
        </button>
      </div>

      {/* Server switcher */}
      <div className="relative min-w-0" ref={serverRef}>
        <button
          type="button"
          onClick={() => setServerMenuOpen((s) => !s)}
          aria-expanded={serverMenuOpen}
          className={[
            'flex max-w-[190px] items-center gap-2.5 rounded-xl border px-2.5 py-2 transition-all sm:max-w-[230px]',
            serverMenuOpen
              ? 'border-blue-400/30 bg-blue-400/10'
              : 'border-white/[0.07] bg-white/[0.035] hover:border-white/15 hover:bg-white/[0.07]',
          ].join(' ')}
        >
          <GuildAvatar guild={guildMeta} size={30} />

          <div className="min-w-0 text-left">
            <div className="text-[9px] font-bold uppercase tracking-[0.13em] text-slate-500">
              Current server
            </div>
            <div className="truncate text-xs font-semibold text-slate-100">
              {guildMeta?.name ?? guild?.name ?? 'Server'}
            </div>
          </div>

          <span className="ml-1 text-[11px] text-slate-500">▾</span>
        </button>

        {serverMenuOpen && (
          <div className="absolute left-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-white/10 bg-[#111c2e] shadow-2xl shadow-black/40">
            <div className="border-b border-white/[0.07] px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">
                Server management
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                Switch server
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto p-2">
              {guilds.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-slate-500">
                  No servers available.
                </div>
              ) : (
                guilds.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setServerMenuOpen(false);
                      navigate(`/g/${g.id}/general/main`);
                    }}
                    className={[
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors',
                      g.id === guildId
                        ? 'border border-blue-400/15 bg-blue-500/10 text-white'
                        : 'border border-transparent text-slate-300 hover:bg-white/[0.05] hover:text-white',
                    ].join(' ')}
                  >
                    <GuildAvatar guild={g} size={30} />

                    <span className="min-w-0 flex-1 truncate text-xs font-medium">
                      {g.name}
                    </span>

                    {g.id === guildId && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300 shadow-[0_0_7px_rgba(103,232,249,0.6)]" />
                    )}
                  </button>
                ))
              )}
            </div>

            <div className="border-t border-white/[0.07] p-2">
              <button
                type="button"
                onClick={() => {
                  setServerMenuOpen(false);
                  navigate('/guilds');
                }}
                className="w-full rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-cyan-300 transition-colors hover:bg-cyan-400/10"
              >
                View all servers →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Breadcrumb */}
      <div className="hidden min-w-0 items-center gap-2 pl-1 md:flex">
        <span className="text-xs text-slate-600">/</span>
        <span className="truncate text-xs font-medium text-slate-400">
          {breadcrumb}
        </span>
      </div>

      <div className="flex-1" />

      {/* Save changes */}
      {dirty && (
        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-amber-400/15 bg-amber-400/[0.06] p-1.5 sm:gap-3 sm:px-3">
          <span className="hidden items-center gap-1.5 text-[11px] font-medium text-amber-300 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.6)]" />
            Unsaved changes
          </span>

          <button
            type="button"
            onClick={discardAll}
            disabled={saving}
            className="hidden rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-40 sm:inline-flex"
          >
            Discard
          </button>

          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 px-3.5 py-2 text-[11px] font-bold text-white shadow-md shadow-blue-950/30 transition-all hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      )}

      {/* User profile */}
      <div className="relative shrink-0" ref={userRef}>
        <button
          type="button"
          onClick={() => setUserMenuOpen((s) => !s)}
          aria-expanded={userMenuOpen}
          className={[
            'flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border bg-gradient-to-br from-slate-700 to-slate-900 text-sm font-bold text-white transition-all',
            userMenuOpen
              ? 'border-cyan-400/40 ring-2 ring-cyan-400/10'
              : 'border-white/10 hover:border-blue-400/40',
          ].join(' ')}
          aria-label="Open user menu"
        >
          {user?.avatar ? (
            <img
              src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            (user?.username ?? '?').charAt(0).toUpperCase()
          )}
        </button>

        {userMenuOpen && (
          <div className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-white/10 bg-[#111c2e] shadow-2xl shadow-black/40">
            <div className="border-b border-white/[0.07] bg-white/[0.025] px-4 py-4">
              <div className="truncate text-sm font-bold text-white">
                {user?.globalName ?? user?.username ?? 'User'}
              </div>
              <div className="mt-1 truncate text-[11px] text-slate-500">
                @{user?.username}
              </div>
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/15 bg-emerald-400/[0.06] px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Connected
              </div>
            </div>

            <div className="space-y-1 p-2">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate('/guilds');
                }}
                className="w-full rounded-xl px-3 py-2.5 text-left text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <span className="mr-2">▦</span>
                Server list
              </button>

              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
                className="w-full rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-red-300 transition-colors hover:bg-red-400/10"
              >
                <span className="mr-2">↪</span>
                Log out
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
