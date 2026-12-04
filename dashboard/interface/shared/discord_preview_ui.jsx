
/**
 * Nexus — discord_preview_ui.jsx
 *
 * Discord-style message preview.
 * Preserves the UI-shape payload and Markdown rendering behavior.
 */

import { memo, useMemo } from 'react';

// ────────────────────────────────────────────────────────────
// Minimal Discord-markdown → JSX
// ────────────────────────────────────────────────────────────

const SLOT_DELIM = '\u0000';

function renderMarkdown(text) {
  if (!text) return null;

  let working = String(text);
  const slots = [];

  const push = (node) => {
    const idx = slots.length;
    slots.push(node);
    return `${SLOT_DELIM}${idx}${SLOT_DELIM}`;
  };

  working = working.replace(/```([\s\S]*?)```/g, (_, code) =>
    push(
      <pre
        key={`codeblock-${slots.length}`}
        className="my-2 overflow-x-auto rounded-lg border border-white/10 bg-[#0b1019] p-3 text-xs leading-relaxed text-cyan-100"
      >
        <code>{code.replace(/^\n/, '')}</code>
      </pre>,
    ),
  );

  working = working.replace(/`([^`\n]+)`/g, (_, code) =>
    push(
      <code
        key={`code-${slots.length}`}
        className="rounded-md border border-white/[0.06] bg-[#101827] px-1.5 py-0.5 font-mono text-xs text-cyan-200"
      >
        {code}
      </code>,
    ),
  );

  working = working.replace(/\*\*([^*]+)\*\*/g, (_, t) =>
    push(<strong key={`b-${slots.length}`} className="font-bold text-white">{t}</strong>),
  );

  working = working.replace(/__([^_]+)__/g, (_, t) =>
    push(<u key={`u-${slots.length}`}>{t}</u>),
  );

  working = working.replace(/~~([^~]+)~~/g, (_, t) =>
    push(<s key={`s-${slots.length}`}>{t}</s>),
  );

  working = working.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) =>
    push(
      <a
        key={`a-${slots.length}`}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[#00a8fc] transition-colors hover:text-cyan-300 hover:underline"
      >
        {label}
      </a>,
    ),
  );

  working = working.replace(/\*([^*]+)\*/g, (_, t) =>
    push(<em key={`i-${slots.length}`}>{t}</em>),
  );

  working = working.replace(/_([^_]+)_/g, (_, t) =>
    push(<em key={`i2-${slots.length}`}>{t}</em>),
  );

  const parts = working.split(/(\u0000\d+\u0000|\n)/g);

  return parts.map((part, i) => {
    if (part === '\n') return <br key={`br-${i}`} />;

    const m = part.match(/^\u0000(\d+)\u0000$/);

    if (m) return slots[Number(m[1])];

    if (part.length === 0) return null;

    return <span key={`t-${i}`}>{part}</span>;
  });
}

// ────────────────────────────────────────────────────────────
// Embed block
// ────────────────────────────────────────────────────────────

function EmbedBlock({ embed, index }) {
  const isEmpty =
    !embed.title &&
    !embed.description &&
    !embed.author?.name &&
    (!embed.fields || embed.fields.length === 0) &&
    !embed.image?.url &&
    !embed.thumbnail?.url &&
    !embed.footer?.text;

  if (isEmpty) return null;

  const borderColor = embed.color || '#1f2023';

  const time = new Date();

  const timestampText = `${time.toLocaleDateString('en-US', {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
  })} ${time.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  const renderedFields = (embed.fields ?? []).filter(
    (f) => f.name && f.value,
  );

  return (
    <div
      key={index}
      className={[
        'mt-3 flex max-w-[520px] overflow-hidden rounded-xl',
        'border border-white/[0.06] bg-[#202127]',
        'shadow-lg shadow-black/10',
        'animate-nx-fade-in',
      ].join(' ')}
      style={{ borderLeft: `4px solid ${borderColor}` }}
    >
      <div className="min-w-0 flex-1 space-y-3 p-3.5 text-sm">
        {embed.author?.name && (
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            {embed.author.icon_url && (
              <img
                src={embed.author.icon_url}
                alt=""
                className="h-6 w-6 rounded-full border border-white/10 object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            )}

            {embed.author.url ? (
              <a
                href={embed.author.url}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-cyan-300 hover:underline"
              >
                {embed.author.name}
              </a>
            ) : (
              <span>{embed.author.name}</span>
            )}
          </div>
        )}

        {embed.title && (
          <div className="text-base font-bold leading-snug text-white">
            {embed.url ? (
              <a
                href={embed.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#00a8fc] transition-colors hover:text-cyan-300 hover:underline"
              >
                {embed.title}
              </a>
            ) : (
              embed.title
            )}
          </div>
        )}

        {embed.description && (
          <div className="whitespace-pre-wrap break-words leading-relaxed text-[#dbdee1]">
            {renderMarkdown(embed.description)}
          </div>
        )}

        {renderedFields.length > 0 && (
          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
            {renderedFields.map((field, i) => (
              <div
                key={i}
                className={field.inline ? 'col-span-1' : 'col-span-full'}
              >
                <div className="mb-1 text-xs font-bold text-white">
                  {field.name}
                </div>

                <div className="whitespace-pre-wrap break-words text-xs leading-relaxed text-[#dbdee1]">
                  {renderMarkdown(field.value)}
                </div>
              </div>
            ))}
          </div>
        )}

        {embed.image?.url && (
          <div className="overflow-hidden rounded-lg border border-white/[0.06]">
            <img
              src={embed.image.url}
              alt=""
              className="mt-0 max-h-72 w-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
        )}

        {(embed.footer?.text || embed.timestamp) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2 text-[11px] text-[#b5bac1]">
            {embed.footer?.icon_url && (
              <img
                src={embed.footer.icon_url}
                alt=""
                className="h-4 w-4 rounded-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            )}

            {embed.footer?.text && <span>{embed.footer.text}</span>}

            {embed.timestamp && (
              <>
                {embed.footer?.text && <span>•</span>}
                <span>{timestampText}</span>
              </>
            )}
          </div>
        )}
      </div>

      {embed.thumbnail?.url && (
        <div className="shrink-0 p-3 pl-0">
          <img
            src={embed.thumbnail.url}
            alt=""
            className="h-20 w-20 rounded-lg border border-white/[0.08] object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </div>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Main
// ────────────────────────────────────────────────────────────

function DiscordPreview({
  payload,
  botName = 'Nexus',
  botAvatarUrl = null,
  emptyMessage = 'Nothing to preview yet. Start typing above.',
}) {
  const content = payload?.content ?? '';

  const embeds = Array.isArray(payload?.embeds)
    ? payload.embeds
    : [];

  const hasSomething =
    (content && content.trim().length > 0) ||
    embeds.some(
      (e) =>
        e.title ||
        e.description ||
        e.author?.name ||
        (e.fields && e.fields.length > 0) ||
        e.image?.url ||
        e.thumbnail?.url ||
        e.footer?.text,
    );

  const time = useMemo(() => {
    return new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  }, []);

  return (
    <div
      className={[
        'relative overflow-hidden rounded-2xl',
        'border border-white/[0.08]',
        'bg-[radial-gradient(ellipse_at_top_left,rgba(37,99,235,0.10),transparent_45%),linear-gradient(145deg,#171b25,#111318)]',
        'p-4 font-sans text-[#dbdee1]',
        'shadow-xl shadow-black/20',
      ].join(' ')}
    >
      <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent" />

      <div className="relative mb-4 flex items-center justify-between border-b border-white/[0.06] pb-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
            Message preview
          </p>
          <p className="mt-0.5 text-[10px] text-slate-600">
            Discord appearance
          </p>
        </div>

        <span className="rounded-full border border-emerald-400/15 bg-emerald-500/[0.08] px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
          LIVE PREVIEW
        </span>
      </div>

      {!hasSomething ? (
        <div className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/10 px-4 py-7 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-blue-400/15 bg-blue-500/10 text-xl">
            💬
          </div>

          <p className="text-sm font-medium text-slate-300">
            {emptyMessage}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Your message will appear here.
          </p>
        </div>
      ) : (
        <div className="flex animate-nx-fade-in gap-3">
          <div className="shrink-0">
            {botAvatarUrl ? (
              <img
                src={botAvatarUrl}
                alt=""
                className="h-10 w-10 rounded-full border border-white/10 object-cover shadow-lg"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-blue-400/20 bg-gradient-to-br from-blue-600 to-cyan-500 text-sm font-bold text-white shadow-lg shadow-blue-950/30">
                {botName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-sm font-bold text-white">
                {botName}
              </span>

              <span className="rounded bg-[#5865f2] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                APP
              </span>

              <span className="text-[11px] text-[#949ba4]">
                Today at {time}
              </span>
            </div>

            {content && (
              <div className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#dbdee1]">
                {renderMarkdown(content)}
              </div>
            )}

            {embeds.map((embed, i) => (
              <EmbedBlock key={i} embed={embed} index={i} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default memo(DiscordPreview);
export { renderMarkdown };
