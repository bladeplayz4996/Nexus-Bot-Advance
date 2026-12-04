
/**
 * Nexus — data_table_ui.jsx
 *
 * Generic data table with column config, empty state, and loading row.
 * Columns: [{ key, header, render, sortable }]
 */

import EmptyState from './empty_state_ui.jsx';

export default function DataTable({
  columns = [],
  rows = [],
  loading = false,
  emptyIcon = '📭',
  emptyTitle = 'No data',
  emptyDescription = '',
  rowKey = (row) => row.id ?? JSON.stringify(row),
  onRowClick = null,
}) {
  if (loading) {
    return (
      <div
        aria-live="polite"
        aria-busy="true"
        className={[
          'relative overflow-hidden rounded-2xl border border-blue-400/15',
          'bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.12),transparent_65%),linear-gradient(145deg,#111c2d,#0b1422)]',
          'px-6 py-10 text-center shadow-xl shadow-black/10',
      ].join(' ')}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent" />

        <div className="mx-auto flex max-w-xs flex-col items-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/10">
            <span className="h-5 w-5 animate-nx-spin rounded-full border-2 border-blue-400 border-t-transparent" />
          </div>

          <p className="text-sm font-semibold text-white">
            Loading data
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Please wait while the latest records are retrieved.
          </p>

          <div className="mt-5 h-1 w-32 overflow-hidden rounded-full bg-white/[0.06]">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-blue-500 to-cyan-400" />
          </div>
        </div>
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="rounded-2xl border border-white/[0.07] bg-[linear-gradient(145deg,#111c2d,#0b1422)] p-4">
        <EmptyState
          icon={emptyIcon}
          title={emptyTitle}
          description={emptyDescription}
        />
      </div>
    );
  }

  return (
    <div
      className={[
        'group/table relative overflow-hidden rounded-2xl',
        'border border-white/[0.08]',
        'bg-[linear-gradient(145deg,#111c2d,#0b1422)]',
        'shadow-xl shadow-black/10 transition-all duration-300',
        'hover:border-blue-400/20',
      ].join(' ')}
    >
      <div className="pointer-events-none absolute inset-x-8 top-0 z-10 h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent" />

      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] border-collapse text-sm">
          <thead>
            <tr className="bg-gradient-to-r from-blue-500/[0.09] via-white/[0.025] to-cyan-500/[0.06]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={[
                    'whitespace-nowrap border-b border-white/[0.08]',
                    'px-4 py-3.5 text-left',
                    'text-[10px] font-bold uppercase tracking-[0.16em]',
                    'text-slate-400',
                  ].join(' ')}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((row, index) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={[
                  'border-b border-white/[0.055] last:border-b-0',
                  'transition-colors duration-200',
                  index % 2 === 1 ? 'bg-white/[0.012]' : 'bg-transparent',
                  onRowClick
                    ? 'cursor-pointer hover:bg-blue-500/[0.08] active:bg-blue-500/[0.12]'
                    : 'hover:bg-white/[0.025]',
                ].join(' ')}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={[
                      'px-4 py-3.5 align-middle',
                      'text-sm text-slate-300',
                    ].join(' ')}
                  >
                    {col.render ? col.render(row) : row[col.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-blue-400/10 to-transparent" />
    </div>
  );
}
