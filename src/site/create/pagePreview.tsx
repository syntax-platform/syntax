// One source for page kind names, one-line previews, and miniature page drawings shared by Create and the chat card.
import type { PageDoc } from '@syntax-platform/course'

export const KIND_NAMES: Record<string, string> = {
  text: 'Read',
  'choose-one': 'Choose One',
  'choose-many': 'Choose Many',
  keypad: 'Keypad',
  plot: 'Graph',
  'match-pairs': 'Match Pairs',
  'put-in-order': 'Put in Order',
  'build-from-tiles': 'Build From Tiles',
}

export function kindName(kind: string): string {
  return KIND_NAMES[kind] ?? kind
}

export function previewLine(input: Record<string, unknown>, fallback = ''): string {
  for (const key of ['prompt', 'title', 'body', 'why']) {
    const value = input[key]
    if (typeof value === 'string' && value.trim()) {
      const clean = value.trim().replace(/\s+/g, ' ')
      return clean.length > 90 ? `${clean.slice(0, 87)}...` : clean
    }
  }
  return fallback || 'Interactive page'
}

/** Real miniature drawing of a page's actual content and kind. */
export function PageMiniPreview({ page }: { page: PageDoc }) {
  const input = (page.input ?? {}) as Record<string, unknown>
  const headline = previewLine(input, page.task ?? '')
  const choices = Array.isArray(input.choices) ? (input.choices as { label?: string }[]) : []
  const items = Array.isArray(input.items) ? (input.items as { label?: string }[]) : []
  const pairs = Array.isArray(input.pairs) ? (input.pairs as { left?: string; right?: string }[]) : []
  const tiles = Array.isArray(input.tiles) ? (input.tiles as string[]) : []

  return (
    <span className="sx-space-mini">
      <span className="sx-space-mini-text">{headline}</span>
      {choices.length > 0 && (
        <span className="sx-space-mini-choices" aria-hidden="true">
          {choices.slice(0, 3).map((choice, idx) => (
            <span key={idx} className="sx-space-mini-chip">
              {choice.label ?? `Option ${idx + 1}`}
            </span>
          ))}
        </span>
      )}
      {items.length > 0 && (
        <span className="sx-space-mini-choices" aria-hidden="true">
          {items.slice(0, 3).map((item, idx) => (
            <span key={idx} className="sx-space-mini-chip">
              {idx + 1}. {item.label ?? `Step ${idx + 1}`}
            </span>
          ))}
        </span>
      )}
      {pairs.length > 0 && (
        <span className="sx-space-mini-choices" aria-hidden="true">
          {pairs.slice(0, 2).map((pair, idx) => (
            <span key={idx} className="sx-space-mini-chip">
              {pair.left ?? ''} = {pair.right ?? ''}
            </span>
          ))}
        </span>
      )}
      {tiles.length > 0 && (
        <span className="sx-space-mini-tiles" aria-hidden="true">
          {tiles.slice(0, 5).map((tile, idx) => (
            <span key={idx} className="sx-space-mini-tile">
              {tile}
            </span>
          ))}
        </span>
      )}
      {page.kind === 'plot' && (
        <svg className="sx-space-mini-plot" viewBox="0 0 80 34" aria-hidden="true">
          <path d="M6 4v24h68" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.35" />
          <path d="M10 25C26 24 36 16 46 9s16-5 24-5" fill="none" stroke="var(--sx-accent)" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      )}
    </span>
  )
}
