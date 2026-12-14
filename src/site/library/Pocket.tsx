// A class's pocket (look-1.md 4): a back, the cards standing in it, and a front in front of them in the class's
// colour. The back and the front are two elements so the cards can sit between them. Built from Builder N's
// p1-gather pocket.
import { forwardRef, memo, useRef, type CSSProperties, type ReactNode } from 'react'
import { Braces, Check, MoreHorizontal, Shield, Sparkle, Users } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import type { CourseCoverHue } from './libraryModel'
import { MenuPanel } from '../ui/menu'
import type { PocketView } from './faces'

/** A class's colour, for its pocket and its header: its own, else its school's. */
export function classColours(hue: CourseCoverHue | undefined): CSSProperties | undefined {
  if (!hue) return undefined
  const pair = COURSE_HUE_LINE_COLORS[hue]
  return { ['--class-light' as string]: pair.light, ['--class-dark' as string]: pair.dark }
}

const pocketColours = (view: PocketView) => (view.doc ? classColours(view.doc.colour ?? view.school?.colour) : undefined)

/** A school's mark. Plain and still for now: the pixel marks come once the owner has judged them. */
export function SchoolMark({ mark, size }: { mark: string; size: number }) {
  const Icon = mark === 'spark' ? Sparkle : mark === 'brackets' ? Braces : Shield
  return <Icon className="sx-shelf-mark" size={size} strokeWidth={2} aria-hidden="true" />
}

export const PocketBack = memo(
  forwardRef<HTMLDivElement, { view: PocketView; width: number; height: number }>(function PocketBack({ view, width, height }, ref) {
    return (
      <div
        ref={ref}
        className="sx-shelf-pocket-back"
        data-other={view.doc ? undefined : true}
        data-past={view.past || undefined}
        style={{ ...pocketColours(view), width, height }}
        aria-hidden="true"
      >
        <span className="sx-shelf-pocket-inside" />
      </div>
    )
  }),
)

function standingWords(view: PocketView): string | null {
  const standing = view.standing
  if (!standing) return null
  if (standing.kind === 'official') return `Official. Agreed by ${standing.by}.`
  if (standing.kind === 'yours') return 'Made by You.'
  return `Unofficial. Made by ${standing.maker ?? 'someone outside the school'}.`
}

/** The line's thing may be cut with "..."; its day never is (look-1.md 4). */
function LiveLine({ line }: { line: string }) {
  const at = line.lastIndexOf(', ')
  if (at <= 0) return <span className="sx-shelf-pocket-line">{line}</span>
  return (
    <span className="sx-shelf-pocket-line">
      <span className="sx-shelf-pocket-line-head">{line.slice(0, at)}</span>
      <span className="sx-shelf-pocket-line-day">{line.slice(at)}</span>
    </span>
  )
}

export interface PocketFrontProps {
  view: PocketView
  width: number
  height: number
  /** In Classes and pressable; otherwise it is only seen leaving. */
  shown: boolean
  onOpen: (id: string) => void
  /** The rows of its three dots while they are open, else null. */
  menu: ReactNode | null
  onMenu: (id: string | null) => void
  onHover: (id: string | null) => void
}

export const PocketFront = memo(
  forwardRef<HTMLDivElement, PocketFrontProps>(function PocketFront({ view, width, height, shown, onOpen, menu, onMenu, onHover }, ref) {
    const dotsRef = useRef<HTMLButtonElement>(null)
    const doc = view.doc
    const standing = standingWords(view)
    const name = doc?.name ?? 'Other Courses'
    const label = doc
      ? `${name}${doc.teacher ? `, ${doc.teacher}` : ''}${view.school ? `, ${view.school.name}` : ''}${
          view.standing?.kind === 'official' ? ', official' : view.standing?.kind === 'community' ? ', unofficial' : ''
        }. ${view.line}.`
      : `Other Courses, ${view.line}`
    return (
      <div
        ref={ref}
        className="sx-shelf-pocket-front"
        data-other={doc ? undefined : true}
        data-past={view.past || undefined}
        style={{ ...pocketColours(view), width, height: height * 0.6, zIndex: menu ? 40 : undefined }}
        inert={!shown}
        aria-hidden={shown ? undefined : true}
        onPointerEnter={event => event.pointerType === 'mouse' && onHover(view.id)}
        onPointerLeave={() => onHover(null)}
      >
        <button type="button" className="sx-shelf-pocket-face" aria-label={label} onClick={() => onOpen(view.id)} data-testid="library-pocket">
          <span className="sx-shelf-pocket-name-row">
            {view.school && <SchoolMark mark={view.school.mark} size={18} />}
            <span className="sx-shelf-pocket-name">{name}</span>
            {doc && view.standing && view.standing.kind !== 'yours' && (
              <span className="sx-shelf-pocket-standing" title={standing ?? undefined}>
                {view.standing.kind === 'official' ? <Check size={11} strokeWidth={2.8} /> : <Users size={11} strokeWidth={2.2} />}
              </span>
            )}
          </span>
          {doc?.teacher && <span className="sx-shelf-pocket-teacher">{doc.teacher}</span>}
          <span className="sx-shelf-pocket-rule" aria-hidden="true" />
          <LiveLine line={view.line} />
        </button>
        {doc && (
          <span className="sx-shelf-pocket-actions">
            <button
              ref={dotsRef}
              type="button"
              className="sx-shelf-pocket-dots"
              aria-label={`More for ${name}`}
              aria-haspopup="menu"
              aria-expanded={Boolean(menu)}
              data-open={menu ? true : undefined}
              onClick={() => onMenu(menu ? null : view.id)}
            >
              <MoreHorizontal size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <MenuPanel open={Boolean(menu)} onClose={() => onMenu(null)} ariaLabel={`${name}`} anchorRef={dotsRef} className="sx-shelf-pocket-menu">
              {menu}
            </MenuPanel>
          </span>
        )}
      </div>
    )
  }),
)
