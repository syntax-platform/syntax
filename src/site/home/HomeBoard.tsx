import { Suspense, lazy, type CSSProperties, type ReactNode } from 'react'
import { usePhone } from '../ui/useMedia'
import { gridOf, sequenceOf, type HomeCard, type useHomeLayout } from './homeLayout'

const HomeBoardEditor = lazy(() =>
  import('./HomeBoardEditor').then(mod => ({ default: mod.HomeBoardEditor })),
)

/**
 * The Board, with an Edit mode (owner, 2026-12-19). At rest it renders the grid directly with no drag-and-drop
 * library loaded; `@dnd-kit/core` is downloaded only when someone enters Edit Home.
 */
export function HomeBoard({ cards, home, editing, onDone }: {
  cards: Record<HomeCard, ReactNode>
  home: ReturnType<typeof useHomeLayout>
  editing: boolean
  onDone: () => void
}) {
  const { layout } = home
  const grid = gridOf(layout)
  const phone = usePhone()
  const empty = layout.order.every(card => layout.hidden.includes(card) || (phone && card === 'progress'))

  const staticBoard = (
    <div
      className="sx-home-board"
      style={{ gridTemplateAreas: grid.areas, gridTemplateColumns: grid.columns, gridTemplateRows: grid.rows }}
    >
      {sequenceOf(layout).map((card, index) =>
        layout.hidden.includes(card) ? null : (
          <div
            key={card}
            className="sx-home-place"
            data-card={card}
            style={{ '--place': card, '--order': index } as CSSProperties}
          >
            <div className="sx-home-place-card">
              <div className="sx-home-place-inside">{cards[card]}</div>
            </div>
          </div>
        ),
      )}
      {empty && <p className="sx-home-empty" data-testid="home-empty">Nothing on Home.</p>}
    </div>
  )

  if (!editing) return staticBoard

  return (
    <Suspense fallback={staticBoard}>
      <HomeBoardEditor cards={cards} home={home} onDone={onDone} />
    </Suspense>
  )
}
