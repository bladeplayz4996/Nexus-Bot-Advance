
export default function EmptyState({
  icon = '📭',
  title = 'Nothing here',
  description = '',
  action = null,
}) {
  return (
    <div className="group relative isolate overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#14233a] via-[#0e1a2d] to-[#091321] px-4 py-14 text-center shadow-[0_16px_50px_rgba(0,0,0,0.2)] transition-all duration-300 hover:border-blue-400/20 hover:shadow-[0_16px_55px_rgba(15,80,180,0.12)] motion-reduce:transition-none">
      {/* Ambient background */}
      <div className="pointer-events-none absolute -left-16 -top-20 -z-10 h-48 w-48 rounded-full bg-blue-500/[0.10] blur-[75px]" />
      <div className="pointer-events-none absolute -bottom-20 -right-16 -z-10 h-48 w-48 rounded-full bg-cyan-400/[0.08] blur-[75px]" />

      {/* Top accent */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent" />

      {/* Icon */}
      <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-blue-400/20 bg-gradient-to-br from-blue-500/15 to-cyan-400/[0.06] text-4xl shadow-[0_8px_30px_rgba(37,99,235,0.12)] transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transition-none">
        <div className="absolute inset-0 rounded-3xl bg-blue-400/[0.04] opacity-0 blur-xl transition-opacity duration-300 group-hover:opacity-100" />
        <span className="relative">{icon}</span>
      </div>

      {/* Content */}
      <h3 className="text-lg font-bold tracking-tight text-white sm:text-xl">
        {title}
      </h3>

      {description && (
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">
          {description}
        </p>
      )}

      {/* Action */}
      {action && (
        <div className="relative mt-6 flex justify-center">
          {action}
        </div>
      )}

      <div className="mx-auto mt-8 h-px w-20 bg-gradient-to-r from-transparent via-blue-400/30 to-transparent" />
      <p className="mt-3 text-[9px] font-semibold uppercase tracking-[0.22em] text-slate-600">
        Nexus • Community Management
      </p>
    </div>
  );
}
