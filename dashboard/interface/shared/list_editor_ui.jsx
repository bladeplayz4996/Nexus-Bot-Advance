
/**
 * Nexus — list_editor_ui.jsx
 *
 * Generic premium inline list editor.
 */

import Button from './button_ui.jsx';
import FieldRenderer from './field_renderer_ui.jsx';

function buildEmpty(itemSchema) {
  const item = {};

  for (const field of itemSchema) {
    item[field.name] =
      field.default ??
      (field.type === 'boolean'
        ? false
        : field.type === 'number'
          ? (field.min ?? 0)
          : '');
  }

  return item;
}

export default function ListEditor({
  label,
  description,
  value = [],
  onChange,
  itemSchema = [],
  featureKey,
  disabled = false,
}) {
  const add = () => onChange([...value, buildEmpty(itemSchema)]);

  const remove = (i) =>
    onChange(value.filter((_, idx) => idx !== i));

  const update = (i, updatedItem) =>
    onChange(value.map((item, idx) => (idx === i ? updatedItem : item)));

  return (
    <div className="relative isolate space-y-4 overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-br from-[#14243a] via-[#101c30] to-[#0a1627] p-4 shadow-[0_12px_35px_rgba(0,0,0,0.16)] sm:p-5">

      {/* Ambient background */}
      <div className="pointer-events-none absolute -right-16 -top-20 -z-10 h-48 w-48 rounded-full bg-blue-500/[0.09] blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-16 -z-10 h-40 w-40 rounded-full bg-cyan-400/[0.06] blur-3xl" />

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-5 w-1 rounded-full bg-gradient-to-b from-blue-400 to-cyan-400" />

            <span className="text-sm font-bold tracking-wide text-slate-100">
              {label}
            </span>

            <span className="rounded-md border border-blue-400/20 bg-blue-500/[0.08] px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
              {value.length} {value.length === 1 ? 'ITEM' : 'ITEMS'}
            </span>
          </div>

          {description && (
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-400">
              {description}
            </p>
          )}
        </div>

        <div className="shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={add}
            disabled={disabled}
          >
            <span className="mr-1.5 text-cyan-300">＋</span>
            Add item
          </Button>
        </div>
      </div>

      <div className="h-px bg-gradient-to-r from-blue-400/30 via-white/[0.07] to-transparent" />

      {/* Empty state */}
      {value.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.12] bg-[#091525]/60 px-4 py-9 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/[0.08] text-xl text-cyan-300 shadow-[0_0_25px_rgba(59,130,246,0.10)]">
            ☷
          </div>

          <p className="text-sm font-semibold text-slate-200">
            No items yet
          </p>

          <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
            Add your first item to start configuring this list.
          </p>

          <div className="mt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={add}
              disabled={disabled}
            >
              ＋ Add first item
            </Button>
          </div>
        </div>
      ) : (
        /* List items */
        <div className="space-y-3">
          {value.map((item, i) => (
            <div
              key={i}
              className={[
                'group relative overflow-hidden rounded-xl border',
                'border-white/[0.08] bg-[#091525]/75 p-3.5 sm:p-4',
                'transition-all duration-200',
                'hover:border-blue-400/25 hover:bg-[#0b192c]',
                'motion-reduce:transition-none',
              ].join(' ')}
            >
              {/* Item accent */}
              <div className="absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-blue-500/70 to-cyan-400/50 opacity-40 transition-opacity group-hover:opacity-100" />

              {/* Item header */}
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-blue-400/20 bg-blue-500/[0.10] font-mono text-xs font-bold text-cyan-300">
                    {String(i + 1).padStart(2, '0')}
                  </span>

                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-300">
                      Item {i + 1}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-600">
                      List entry
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => remove(i)}
                  disabled={disabled}
                  className={[
                    'shrink-0 rounded-lg border border-red-400/10',
                    'bg-red-500/[0.05] px-2.5 py-1.5',
                    'text-[11px] font-semibold text-red-300',
                    'transition-all duration-200',
                    'hover:border-red-400/25 hover:bg-red-500/[0.12] hover:text-red-200',
                    'focus:outline-none focus:ring-2 focus:ring-red-400/30',
                    'disabled:cursor-not-allowed disabled:opacity-40',
                    'motion-reduce:transition-none',
                  ].join(' ')}
                >
                  Remove
                </button>
              </div>

              {/* Item fields */}
              <div className="space-y-4">
                {itemSchema.map((field) => (
                  <FieldRenderer
                    key={field.name}
                    field={field}
                    parentConfig={item}
                    onChange={(updatedItem) => update(i, updatedItem)}
                    featureKey={featureKey}
                    disabled={disabled}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Footer */}
      {value.length > 0 && (
        <div className="flex items-center justify-between border-t border-white/[0.06] pt-3">
          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-600">
            Nexus list editor
          </span>

          <span className="text-[10px] font-medium text-slate-500">
            {value.length} configured
          </span>
        </div>
      )}
    </div>
  );
}
