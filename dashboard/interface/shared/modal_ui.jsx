
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

export default function Modal({
  open,
  onClose,
  title,
  children,
  footer = null,
  size = 'md',
}) {
  useEffect(() => {
    if (!open) return;

    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };

    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  const sizeCls = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  }[size] ?? 'max-w-lg';

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-5">

      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[#020617]/80 backdrop-blur-md"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={[
          'relative isolate my-auto flex max-h-[92vh] w-full flex-col',
          sizeCls,
          'overflow-hidden rounded-2xl sm:rounded-3xl',
          'border border-white/[0.10]',
          'bg-gradient-to-br from-[#14243a] via-[#101c30] to-[#091525]',
          'shadow-[0_30px_100px_rgba(0,0,0,0.65)]',
          'animate-nx-fade-in',
        ].join(' ')}
      >
        {/* Ambient lighting */}
        <div className="pointer-events-none absolute -right-24 -top-28 -z-10 h-72 w-72 rounded-full bg-blue-500/[0.12] blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 -z-10 h-64 w-64 rounded-full bg-cyan-400/[0.07] blur-[90px]" />

        {/* Top accent */}
        <div className="h-[2px] shrink-0 bg-gradient-to-r from-blue-600 via-cyan-300 to-blue-500" />

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.07] px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-400/20 bg-blue-500/[0.10] shadow-[0_0_20px_rgba(59,130,246,0.10)]">
              <span className="text-sm font-black text-cyan-300">N</span>
            </div>

            <div className="min-w-0">
              <p className="truncate text-base font-bold text-white">
                {title}
              </p>
              <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.17em] text-slate-500">
                Nexus Dashboard
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={[
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
              'border border-white/[0.07] bg-white/[0.035]',
              'text-slate-400 transition-all duration-200',
              'hover:border-red-400/20 hover:bg-red-500/10 hover:text-red-300',
              'focus:outline-none focus:ring-2 focus:ring-cyan-400/30',
              'active:scale-95 motion-reduce:transition-none',
            ].join(' ')}
            title="Close"
            aria-label="Close modal"
          >
            <span className="text-sm">✕</span>
          </button>
        </div>

        {/* Content */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 sm:py-6">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-white/[0.07] bg-[#081525]/50 px-4 py-3 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
