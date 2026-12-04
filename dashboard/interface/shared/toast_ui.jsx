
import { useToast } from '../context/toast_context.jsx';

const STYLES = {
  success: {
    card: 'border-emerald-400/20 bg-[#0d211f]/95',
    icon: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300',
    accent: 'bg-emerald-400',
    glow: 'shadow-emerald-500/[0.08]',
  },
  error: {
    card: 'border-red-400/20 bg-[#26151d]/95',
    icon: 'border-red-400/20 bg-red-400/10 text-red-300',
    accent: 'bg-red-400',
    glow: 'shadow-red-500/[0.08]',
  },
  warn: {
    card: 'border-amber-400/20 bg-[#251e13]/95',
    icon: 'border-amber-400/20 bg-amber-400/10 text-amber-300',
    accent: 'bg-amber-400',
    glow: 'shadow-amber-500/[0.08]',
  },
  info: {
    card: 'border-blue-400/20 bg-[#101e35]/95',
    icon: 'border-blue-400/20 bg-blue-400/10 text-cyan-300',
    accent: 'bg-cyan-400',
    glow: 'shadow-blue-500/[0.08]',
  },
};

const ICON = {
  success: '✓',
  error: '!',
  warn: '⚡',
  info: 'i',
};

export default function ToastContainer() {
  const { toasts, dismiss } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-3 top-3 z-[60] flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-3 sm:right-5 sm:top-5 sm:w-full">

      {toasts.map((t) => {
        const style = STYLES[t.type] ?? STYLES.info;
        const icon = ICON[t.type] ?? ICON.info;

        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto group relative overflow-hidden rounded-2xl border p-4 shadow-2xl backdrop-blur-2xl transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 ${style.card} ${style.glow} animate-nx-toast-in`}
          >
            {/* Accent line */}
            <div className={`absolute inset-y-0 left-0 w-[3px] ${style.accent}`} />

            {/* Ambient glow */}
            <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-white/[0.035] blur-2xl" />

            <div className="relative flex items-start gap-3">

              {/* Icon */}
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-sm font-bold shadow-inner ${style.icon}`}>
                {icon}
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1 pt-0.5">
                {t.title && (
                  <p className="truncate text-sm font-semibold tracking-tight text-white">
                    {t.title}
                  </p>
                )}

                {t.description && (
                  <p className="mt-1 text-xs leading-relaxed text-slate-300/90">
                    {t.description}
                  </p>
                )}
              </div>

              {/* Dismiss */}
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-all duration-200 hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-white/30"
                title="Dismiss"
                aria-label="Dismiss notification"
              >
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  className="h-4 w-4"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <path
                    d="m5 5 10 10M15 5 5 15"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            {/* Bottom highlight */}
            <div className="pointer-events-none absolute bottom-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />
          </div>
        );
      })}
    </div>
  );
}
