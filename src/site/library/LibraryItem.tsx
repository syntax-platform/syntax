import { useCallback, useRef, useState } from 'react'
import { Award, Ellipsis, Info, PenLine, Trash2 } from 'lucide-react'
import { byLine, getNextLessonForCourse } from '../courses'
import { LessonTile } from '../pixelCards/LessonTile'
import { Part } from '../slots/Part'
import { MenuItem, MenuPanel } from '../ui/menu'
import { formatCardAriaLabel, getCourseState } from './libraryModel'
import type { YourLesson } from './yours'

/** The menu's own width and the page's edge: nearer the left side than this, it opens to the right. */
const MENU_ROOM = 226

export interface LibraryItemActions {
  onOpen: (lesson: YourLesson) => void
  onDetails: (lesson: YourLesson) => void
  onSeeCard: (lesson: YourLesson) => void
  onChange: (lesson: YourLesson) => void
  onRemove: (lesson: YourLesson) => void
}

function quietLine({ course, origin, madeWithAi }: YourLesson, isOffline: boolean): string {
  if (course.disabled) return 'Turned Off'
  if (madeWithAi) return 'Made With AI'
  return course.subject ?? (origin === 'you' ? 'Made by You' : byLine(course.author))
}

/** What pressing it opens: the next lesson inside, by name. A finished one has nothing next. */
function nextLine({ site, course }: YourLesson): string | undefined {
  if (getCourseState(course) === 'finished') return undefined
  const next = getNextLessonForCourse(site)
  return `${next.lessonNumber === 1 ? 'First' : 'Next'}: ${next.lessonTitle}`
}

/** A card in the Library. Pressing it opens the lesson; everything else is in its one menu. */
export function LibraryItem({
  lesson,
  large = false,
  statusBadge,
  isOffline,
  justAdded,
  actions,
}: {
  lesson: YourLesson
  /** The Continue row: the same key, larger. */
  large?: boolean
  /** Quiet status pill on the cover's top left (Last Played, New, Added). */
  statusBadge?: string
  isOffline: boolean
  justAdded: boolean
  actions: LibraryItemActions
}) {
  const { course, origin } = lesson
  const [menuOpen, setMenuOpen] = useState(false)
  const [place, setPlace] = useState<{ align: 'start' | 'end'; focus: 'first' | 'panel' }>({ align: 'end', focus: 'first' })
  const dotsRef = useRef<HTMLButtonElement>(null)
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const pick = (action: (lesson: YourLesson) => void) => () => {
    closeMenu()
    action(lesson)
  }

  return (
    <div className="sx-library-item">
      {/* An extension may draw this card its own way; the menu beside it stays Syntax's. */}
      <Part id="library.card.cover@1" model={{ course, isOffline, justAdded }}>
      <LessonTile
        lesson={course}
        href={`#/course/${encodeURIComponent(course.id)}`}
        line={quietLine(lesson, isOffline)}
        next={nextLine(lesson)}
        large={large}
        ariaLabel={formatCardAriaLabel(course, isOffline)}
        muted={course.disabled}
        justAdded={justAdded}
        progress
        official={origin === 'syntax'}
        badge={statusBadge ? <span className="sx-library-status-pill" data-last={statusBadge === 'Last Played' || undefined}>{statusBadge}</span> : undefined}
        testId="library-course-card"
        onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          actions.onOpen(lesson)
        }}
      />
      </Part>
      {/* Laid over the card and part of it: pointing at it keeps the card as it was under the pointer (PressFace). */}
      <div className="sx-library-item-more" data-press-keep>
        <button
          ref={dotsRef}
          type="button"
          className="sx-library-dots"
          aria-label={`More for ${course.name}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          data-testid={`lesson-manage-${course.id}`}
          onClick={event => {
            const { right } = event.currentTarget.getBoundingClientRect()
            setPlace({ align: right < MENU_ROOM ? 'start' : 'end', focus: event.detail === 0 ? 'first' : 'panel' })
            setMenuOpen(!menuOpen)
          }}
        >
          <Ellipsis size={18} strokeWidth={2} aria-hidden="true" />
        </button>
        <MenuPanel
          open={menuOpen}
          onClose={closeMenu}
          anchorRef={dotsRef}
          align={place.align}
          initialFocus={place.focus}
          ariaLabel={`More for ${course.name}`}
          testId={`lesson-menu-${course.id}`}
        >
          <MenuItem icon={<Info size={16} strokeWidth={2} />} testId={`lesson-details-${course.id}`} onSelect={pick(actions.onDetails)}>
            Details
          </MenuItem>
          {getCourseState(course) === 'finished' && (
            <MenuItem icon={<Award size={16} strokeWidth={2} />} testId={`lesson-card-${course.id}`} onSelect={pick(actions.onSeeCard)}>
              See Your Card
            </MenuItem>
          )}
          {origin === 'you' && (
            <MenuItem icon={<PenLine size={16} strokeWidth={2} />} testId={`lesson-change-${course.id}`} onSelect={pick(actions.onChange)}>
              Change in Create
            </MenuItem>
          )}
          <MenuItem icon={<Trash2 size={16} strokeWidth={2} />} danger testId={`lesson-remove-${course.id}`} onSelect={pick(actions.onRemove)}>
            Remove From Library
          </MenuItem>
        </MenuPanel>
      </div>
    </div>
  )
}
