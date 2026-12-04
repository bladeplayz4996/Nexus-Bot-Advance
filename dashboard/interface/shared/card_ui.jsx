
export function Card({ children, className = '', padded = true }) {
  return (
    <div
      className={[
        'group/card relative isolate rounded-2xl border border-white/[0.08]',
        'bg-[radial-gradient(ellipse_at_top_left,rgba(37,99,235,0.16),transparent_52%),radial-gradient(ellipse_at_bottom_right,rgba(6,182,212,0.10),transparent_45%),linear-gradient(145deg,#111c2d_0%,#0d1524_55%,#0a1220_100%)]',
        'shadow-[0_8px_30px_rgba(0,0,0,0.18)]',
        'transition-all duration-300 ease-out',
        'hover:border-blue-400/20 hover:shadow-[0_12px_36px_rgba(0,0,0,0.28)]',
        'focus-within:border-blue-400/30',
        'motion-reduce:transition-none',
        'before:pointer-events-none before:absolute before:inset-x-8 before:top-0 before:h-px',
        'before:bg-gradient-to-r before:from-transparent before:via-cyan-400/40 before:to-transparent',
        padded ? 'p-4 md:p-5' : '',
        className,
      ].join(' ')}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, description, actions = null, icon = null }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/20 bg-gradient-to-br from-blue-500/20 to-cyan-500/10 text-xl shadow-inner shadow-blue-400/5">
            {icon}
          </div>
        )}

        <div className="min-w-0">
          <h3 className="text-base font-semibold tracking-tight text-white">
            {title}
          </h3>

          {description && (
            <p className="mt-1 text-sm leading-relaxed text-slate-400">
              {description}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex shrink-0 items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}

export function CardBody({ children, className = '' }) {
  return (
    <div className={`space-y-4 ${className}`}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className = '' }) {
  return (
    <div
      className={[
        'mt-5 border-t border-white/[0.07] pt-4',
        'bg-gradient-to-r from-transparent via-white/[0.015] to-transparent',
        className,
      ].join(' ')}
    >
      {children}
    </div>
  );
}

export default Card;
