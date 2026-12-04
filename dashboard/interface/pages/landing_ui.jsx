
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api_client.js';
import { useSession } from '../context/session_context.jsx';

export default function LandingPage() {
  const navigate = useNavigate();
  const { status, refresh } = useSession();

  useEffect(() => {
    if (status === 'authenticated') navigate('/guilds', { replace: true });
  }, [status, navigate]);

  const onLogin = () => {
    window.location.href = api.loginUrl();
  };

  const handleRefresh = async () => {
    await refresh();
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#080f1d] text-slate-100">
      {/* Background glow */}
      <div className="pointer-events-none absolute -left-40 -top-40 h-[30rem] w-[30rem] rounded-full bg-blue-600/[0.10] blur-[110px]" />
      <div className="pointer-events-none absolute -right-40 top-32 h-[32rem] w-[32rem] rounded-full bg-cyan-500/[0.07] blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-blue-500/[0.05] blur-[100px]" />

      <header className="relative z-10 border-b border-white/[0.06] bg-[#0b1425]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/25 bg-gradient-to-br from-blue-500 to-blue-700 text-lg font-black text-white shadow-lg shadow-blue-950/40">
              N
            </div>
            <div>
              <div className="text-base font-bold tracking-wide text-white">Nexus</div>
              <div className="text-[9px] font-semibold uppercase tracking-[0.2em] text-cyan-400">
                Control Panel
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-400 transition hover:border-blue-400/30 hover:bg-blue-500/[0.08] hover:text-cyan-300"
          >
            <span>↻</span>
            Refresh session
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-5 pb-16 sm:px-8">
        {/* Hero */}
        <section className="mx-auto max-w-5xl pb-16 pt-20 text-center sm:pb-20 sm:pt-28">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.07] px-4 py-2">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_9px_rgba(34,211,238,0.9)]" />
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-300 sm:text-xs">
              One Bot. Complete Server Management.
            </span>
          </div>

          <h1 className="text-4xl font-black leading-[1.12] tracking-tight text-white sm:text-5xl md:text-6xl lg:text-7xl">
            Run your Discord server
            <br />
            <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-blue-400 bg-clip-text text-transparent">
              from one dashboard.
            </span>
          </h1>

          <p className="mx-auto mt-7 max-w-2xl text-sm leading-7 text-slate-400 sm:text-base sm:leading-8 md:text-lg">
            Moderation, leveling, economy, giveaways, auto-roles, tickets, backups,
            and forty more features — with a single, honest configuration surface.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onLogin}
              className="group inline-flex items-center justify-center gap-3 rounded-xl bg-[#5865F2] px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#5865F2]/20 transition hover:-translate-y-0.5 hover:bg-[#4752C4] hover:shadow-xl hover:shadow-[#5865F2]/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080f1d]"
            >
              <span className="text-lg transition-transform group-hover:scale-110">◆</span>
              Login with Discord
              <span className="text-white/70">→</span>
            </button>

            <a
              href="https://discord.com/oauth2/authorize?client_id=0&permissions=8&scope=bot%20applications.commands"
              onClick={(e) => e.preventDefault()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.035] px-7 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-blue-400/30 hover:bg-blue-500/[0.08] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              title="Invite link appears once the bot is deployed"
            >
              <span className="text-base text-cyan-300">＋</span>
              Add Nexus to your server
            </a>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            <span className="flex items-center gap-2">
              <span className="text-emerald-400">✓</span>
              Community management
            </span>
            <span className="flex items-center gap-2">
              <span className="text-emerald-400">✓</span>
              Utility
            </span>
            <span className="flex items-center gap-2">
              <span className="text-emerald-400">✓</span>
              Fun
            </span>
          </div>
        </section>

        {/* Feature overview */}
        <section className="mx-auto max-w-6xl">
          <div className="mb-8 text-center">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-400">
              Everything in one place
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Built for your community
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-400">
              Powerful server tools, organized into one connected experience.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: '🛡️',
                title: 'Moderation & Security',
                desc: 'Anti-nuke, anti-raid, verification, quarantine, and full audit logs.',
                accent: 'blue',
              },
              {
                icon: '💰',
                title: 'Economy Engine',
                desc: 'Wallet, bank, work, crime, shop, and role rewards with safe transactions.',
                accent: 'cyan',
              },
              {
                icon: '🎭',
                title: 'Roles & Engagement',
                desc: 'Auto roles, reaction roles, leveling, starboard, and birthdays.',
                accent: 'indigo',
              },
              {
                icon: '✉️',
                title: 'Messaging & Automation',
                desc: 'Welcome cards, auto-responders, tickets, giveaways, forms, and calendars.',
                accent: 'cyan',
              },
              {
                icon: '📡',
                title: 'Social Feeds',
                desc: 'YouTube, Twitch, and RSS notifications with smart deduplication.',
                accent: 'blue',
              },
              {
                icon: '⚙️',
                title: 'Complete Dashboard',
                desc: 'Every setting lives here. Live previews, safe saves, and typed validation.',
                accent: 'indigo',
              },
            ].map((f) => (
              <div
                key={f.title}
                className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101b2d]/90 p-5 transition-all duration-200 hover:-translate-y-1 hover:border-blue-400/30 hover:bg-[#142239] hover:shadow-xl hover:shadow-blue-950/20 sm:p-6"
              >
                <div
                  className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-3xl transition-opacity group-hover:opacity-100 ${
                    f.accent === 'cyan'
                      ? 'bg-cyan-500/10 opacity-50'
                      : f.accent === 'indigo'
                        ? 'bg-indigo-500/10 opacity-50'
                        : 'bg-blue-500/10 opacity-50'
                  }`}
                />

                <div className="relative">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-blue-400/15 bg-gradient-to-br from-blue-500/15 to-cyan-500/[0.06] text-2xl shadow-inner">
                    {f.icon}
                  </div>

                  <h3 className="mt-5 text-sm font-bold text-white transition-colors group-hover:text-cyan-200">
                    {f.title}
                  </h3>

                  <p className="mt-2 text-xs leading-6 text-slate-400 sm:text-sm">
                    {f.desc}
                  </p>

                  <div className="mt-5 h-px w-10 bg-gradient-to-r from-blue-400/60 to-transparent transition-all duration-200 group-hover:w-20" />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto mt-16 max-w-5xl overflow-hidden rounded-2xl border border-blue-400/15 bg-gradient-to-r from-[#122443] via-[#102039] to-[#0e1b30] p-6 text-center sm:p-9">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/[0.08] text-xl font-black text-cyan-300">
            N
          </div>
          <h2 className="mt-4 text-xl font-bold text-white sm:text-2xl">
            Your community. Your control.
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-400">
            Bring your server management tools together with Nexus.
          </p>
          <button
            type="button"
            onClick={onLogin}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/30 transition hover:-translate-y-0.5 hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            Login with Discord
            <span>→</span>
          </button>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/[0.06] bg-[#0a1220]/80 px-5 py-7 text-center">
        <div className="flex items-center justify-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-600 text-[10px] font-black text-white">
            N
          </span>
          <span className="text-xs font-bold tracking-wide text-slate-300">Nexus</span>
        </div>
        <p className="mt-2 text-[10px] font-medium uppercase tracking-[0.16em] text-slate-600">
          v0.1.0 — One Bot. Complete Server Management.
        </p>
      </footer>
    </div>
  );
}
