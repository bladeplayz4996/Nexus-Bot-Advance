
import { forwardRef } from 'react';

const VARIANTS = {
  primary: 'bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white shadow-lg shadow-blue-950/25 disabled:from-blue-800/40 disabled:to-blue-700/40 disabled:text-slate-400 disabled:shadow-none',
  secondary: 'border border-white/10 bg-white/[0.05] hover:bg-white/[0.09] hover:border-blue-400/30 text-slate-200 disabled:opacity-50',
  ghost: 'bg-transparent hover:bg-white/[0.06] text-slate-300 hover:text-white disabled:opacity-50',
  danger: 'border border-red-500/20 bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-950/20 disabled:bg-red-800/40 disabled:text-slate-400 disabled:shadow-none',
  success: 'border border-emerald-400/20 bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/20 disabled:opacity-50',
};

const SIZES = {
  sm: 'px-2.5 py-1.5 text-xs',
  md: 'px-3.5 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base',
};

const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    className = '',
    children,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-lg font-semibold',
        'transition-all duration-200 active:scale-[0.98]',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080d19]',
        'disabled:cursor-not-allowed disabled:active:scale-100',
        VARIANTS[variant] ?? VARIANTS.primary,
        SIZES[size] ?? SIZES.md,
        className,
      ].join(' ')}
      {...rest}
    >
      {loading && (
        <span className="h-3 w-3 animate-nx-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
});

export default Button;
