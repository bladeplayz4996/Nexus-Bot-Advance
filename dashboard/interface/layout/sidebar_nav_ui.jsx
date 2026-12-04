
import { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { NAV_SECTIONS } from '../lib/nav_config.js';

function SidebarLink({ to, label, icon, active, collapsed }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) => {
        const isOn = active ?? isActive;

        return [
          'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-200',
          isOn
            ? 'border border-blue-400/20 bg-gradient-to-r from-blue-500/20 to-cyan-400/10 text-white shadow-sm shadow-blue-950/20'
            : 'border border-transparent text-slate-400 hover:border-white/[0.06] hover:bg-white/[0.05] hover:text-slate-100',
          collapsed ? 'md:justify-center md:px-2.5' : '',
        ].join(' ');
      }}
    >
      {({ isActive }) => {
        const isOn = active ?? isActive;

        return (
          <>
            {isOn && (
              <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-blue-400 to-cyan-300" />
            )}

            {icon && (
              <span
                className={[
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-center text-sm transition-colors',
                  isOn
                    ? 'bg-blue-400/15 text-cyan-300'
                    : 'bg-white/[0.035] text-slate-400 group-hover:bg-white/[0.07] group-hover:text-slate-200',
                ].join(' ')}
              >
                {icon}
              </span>
            )}

            <span className={collapsed ? 'md:hidden lg:inline' : ''}>
              {label}
            </span>

            {isOn && (
              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(103,232,249,0.65)]" />
            )}
          </>
        );
      }}
    </NavLink>
  );
}

export default function SidebarNav({
  guildId,
  mobileOpen,
  onMobileClose,
  desktopCollapsed,
  onToggleDesktop,
}) {
  const location = useLocation();

  // Close mobile drawer on route change
  useEffect(() => {
    onMobileClose();
  }, [location.pathname, onMobileClose]);

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/75 backdrop-blur-sm md:hidden"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={[
          'fixed inset-y-0 left-0 z-40 flex flex-col overflow-hidden border-r border-white/[0.07] bg-[#080f1e] text-white shadow-2xl shadow-black/20',
          'transition-transform duration-200 ease-out',
          'md:static md:translate-x-0 md:z-0 md:shadow-none md:transition-[width]',
          mobileOpen ? 'translate-x-0 w-72' : '-translate-x-full md:translate-x-0',
          desktopCollapsed ? 'md:w-[76px]' : 'md:w-64',
        ].join(' ')}
      >
        {/* Brand header */}
        <div
          className={[
            'relative flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.07] px-4',
            desktopCollapsed ? 'md:justify-center md:px-2' : '',
          ].join(' ')}
        >
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/40 to-transparent" />

          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-300/20 bg-gradient-to-br from-blue-500 to-cyan-400 text-base font-extrabold text-white shadow-lg shadow-blue-500/20">
            N
          </div>

          <div className={desktopCollapsed ? 'md:hidden lg:block' : ''}>
            <div className="text-[15px] font-bold tracking-wide text-white">
              Nexus
            </div>
            <div className="text-[10px] font-medium tracking-[0.16em] text-slate-500">
              CONTROL PANEL
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleDesktop}
            className="ml-auto hidden h-8 w-8 items-center justify-center rounded-lg border border-white/[0.07] text-lg text-slate-400 transition-colors hover:border-blue-400/30 hover:bg-blue-400/10 hover:text-cyan-300 md:flex"
            title={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {desktopCollapsed ? '»' : '«'}
          </button>

          <button
            type="button"
            onClick={onMobileClose}
            className="ml-auto flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.07] hover:text-white md:hidden"
            title="Close sidebar"
            aria-label="Close sidebar"
          >
            ✕
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {NAV_SECTIONS.map((section) => (
            <div key={section.key}>
              <div
                className={[
                  'mb-2 flex items-center gap-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500',
                  desktopCollapsed ? 'md:hidden lg:flex' : '',
                ].join(' ')}
              >
                <span className="text-xs text-blue-400/80">
                  {section.icon}
                </span>
                <span>{section.label}</span>
              </div>

              <div className="space-y-1">
                {section.items.map((item) => (
                  <SidebarLink
                    key={item.key}
                    to={`/g/${guildId}/${section.key}/${item.key}`}
                    label={item.label}
                    icon={
                      section.items.indexOf(item) === 0
                        ? <span className="text-xs">{section.icon}</span>
                        : <span className="text-[10px]">•</span>
                    }
                    collapsed={desktopCollapsed}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div
          className={[
            'shrink-0 border-t border-white/[0.07] p-3',
            desktopCollapsed ? 'md:hidden lg:block' : '',
          ].join(' ')}
        >
          <div className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.025] px-3 py-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-xs font-bold text-cyan-300">
              N
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-300">
                Nexus Dashboard
              </div>
              <div className="text-[10px] text-slate-500">
                Version 0.1.0
              </div>
            </div>

            <span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_7px_rgba(52,211,153,0.5)]" />
          </div>
        </div>
      </aside>
    </>
  );
}
