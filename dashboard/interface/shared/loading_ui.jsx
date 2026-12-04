
export default function LoadingScreen({ label = 'Loading…' }) {
  return (
    <div className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#070e1b] px-5">

      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-600/[0.13] blur-[110px]" />
        <div className="absolute -bottom-40 -right-28 h-[28rem] w-[28rem] rounded-full bg-cyan-500/[0.10] blur-[120px]" />
        <div className="absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/[0.06] blur-[100px]" />
      </div>

      {/* Subtle grid */}
      <div
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(148,163,184,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.35) 1px, transparent 1px)',
          backgroundSize: '42px 42px',
        }}
      />

      {/* Loading panel */}
      <div className="relative flex w-full max-w-sm flex-col items-center overflow-hidden rounded-3xl border border-white/[0.09] bg-gradient-to-b from-[#14243a]/95 to-[#0b1728]/95 px-8 py-11 text-center shadow-[0_25px_100px_rgba(0,0,0,0.45)] backdrop-blur-2xl">

        {/* Top accent */}
        <div className="absolute left-8 right-8 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent" />

        {/* Loader */}
        <div className="relative mb-7 flex h-24 w-24 items-center justify-center">

          {/* Outer rotating ring */}
          <div className="absolute inset-0 rounded-full border border-blue-400/15" />

          <div
            className="absolute inset-0 rounded-full border-2 border-transparent border-t-blue-400 border-r-cyan-400"
            style={{ animation: 'nx-loader-spin 2s linear infinite' }}
          />

          {/* Inner ring */}
          <div
            className="absolute inset-3 rounded-full border border-cyan-300/20"
            style={{ animation: 'nx-loader-reverse 3s linear infinite' }}
          />

          {/* Core */}
          <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-300/25 bg-gradient-to-br from-blue-500/25 to-cyan-400/10 shadow-[0_0_30px_rgba(59,130,246,0.22)]">
            <span className="text-2xl font-black text-cyan-300">N</span>
          </div>

          {/* Orbit dot */}
          <div className="absolute right-2 top-3 h-2.5 w-2.5 rounded-full bg-cyan-300 shadow-[0_0_14px_rgba(103,232,249,0.9)]" />
        </div>

        {/* Branding */}
        <div className="mb-2 flex items-center gap-2">
          <span className="text-lg font-black tracking-[0.22em] text-white">
            NEXUS
          </span>
          <span className="rounded-md border border-blue-400/20 bg-blue-500/10 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-cyan-300">
            SYSTEM
          </span>
        </div>

        <p className="max-w-full break-words text-sm font-medium text-slate-300">
          {label}
        </p>

        <p className="mt-2 text-[11px] text-slate-500">
          Preparing your dashboard experience
        </p>

        {/* Animated progress indicator */}
        <div className="mt-8 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full w-1/3 rounded-full bg-gradient-to-r from-blue-500 via-cyan-300 to-blue-500"
            style={{
              animation: 'nx-loader-progress 1.8s ease-in-out infinite',
            }}
          />
        </div>

        <div className="mt-3 flex w-full items-center justify-between">
          <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-600">
            Community Management
          </span>
          <span className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wider text-cyan-400/80">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
            Loading
          </span>
        </div>
      </div>

      {/* Footer */}
      <div className="absolute bottom-6 text-[10px] font-medium tracking-wider text-slate-700">
        NEXUS • COMMUNITY MANAGEMENT • UTILITY • FUN
      </div>

      {/* Component animations */}
      <style>{`
        @keyframes nx-loader-spin {
          to { transform: rotate(360deg); }
        }

        @keyframes nx-loader-reverse {
          to { transform: rotate(-360deg); }
        }

        @keyframes nx-loader-progress {
          0% { transform: translateX(-110%); }
          50% { transform: translateX(100%); }
          100% { transform: translateX(310%); }
        }

        @media (prefers-reduced-motion: reduce) {
          .animate-pulse {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
