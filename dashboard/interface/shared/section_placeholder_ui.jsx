
import Card, { CardBody } from './card_ui.jsx';

export default function SectionPlaceholder({
  title,
  description,
  note = null,
  items = [],
}) {
  return (
    <div className="relative isolate space-y-6 overflow-hidden animate-nx-fade-in">

      {/* Ambient background */}
      <div className="pointer-events-none absolute -right-24 top-0 -z-10 h-72 w-72 rounded-full bg-blue-600/[0.08] blur-[100px]" />
      <div className="pointer-events-none absolute -left-24 top-52 -z-10 h-64 w-64 rounded-full bg-cyan-500/[0.06] blur-[100px]" />

      {/* Page header */}
      <header className="relative">
        <div className="mb-2 flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400/80">
            Nexus Dashboard
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {title}
        </h1>

        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
            {description}
          </p>
        )}
      </header>

      {/* Placeholder card */}
      <Card>
        <CardBody>
          <div className="relative overflow-hidden py-8 sm:py-12">

            {/* Decorative glow */}
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/[0.07] blur-[75px]" />

            <div className="relative mx-auto max-w-2xl text-center">

              {/* Icon */}
              <div className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center">
                <div className="absolute inset-0 rounded-[28px] border border-blue-400/20 bg-gradient-to-br from-blue-500/15 to-cyan-500/[0.06] rotate-6 transition-transform duration-500 hover:rotate-12" />

                <div className="relative flex h-20 w-20 items-center justify-center rounded-[24px] border border-white/[0.08] bg-gradient-to-br from-[#172b4c] to-[#0b1930] shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
                  <span className="text-4xl">🚧</span>
                </div>

                <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border border-[#14243e] bg-blue-500 text-xs text-white shadow-lg shadow-blue-500/30">
                  !
                </span>
              </div>

              {/* Status */}
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-400/15 bg-cyan-400/[0.06] px-3 py-1.5">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-300">
                  Coming in STEP 16
                </span>
              </div>

              <h3 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                Ready for STEP 16
              </h3>

              <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-400">
                {note ?? 'This page will be wired to the feature API in STEP 16. All bot logic and API endpoints for this feature are already live.'}
              </p>

              {/* Planned items */}
              {items.length > 0 && (
                <div className="mx-auto mt-8 max-w-md rounded-2xl border border-white/[0.07] bg-[#080f20]/60 p-4 text-left shadow-inner shadow-black/10">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      Planned capabilities
                    </span>

                    <span className="rounded-md border border-blue-400/15 bg-blue-500/10 px-2 py-1 text-[9px] font-semibold text-blue-300">
                      {items.length} ITEMS
                    </span>
                  </div>

                  <ul className="space-y-3">
                    {items.map((it, i) => (
                      <li
                        key={i}
                        className="group flex items-start gap-3 rounded-lg px-2 py-1.5 transition-colors duration-200 hover:bg-white/[0.025]"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-cyan-400/15 bg-cyan-400/[0.07] text-[10px] font-bold text-cyan-300 transition-colors group-hover:border-cyan-400/30 group-hover:bg-cyan-400/15">
                          {i + 1}
                        </span>

                        <span className="text-xs leading-relaxed text-slate-300 transition-colors group-hover:text-white">
                          {it}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Footer */}
              <div className="mt-8 flex items-center justify-center gap-2 text-[10px] font-medium uppercase tracking-wider text-slate-500">
                <span className="h-px w-8 bg-gradient-to-r from-transparent to-slate-600" />
                <span>Nexus Development</span>
                <span className="h-px w-8 bg-gradient-to-l from-transparent to-slate-600" />
              </div>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
