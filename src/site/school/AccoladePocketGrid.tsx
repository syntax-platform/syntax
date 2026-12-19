import { useEffect, useRef, type CSSProperties } from 'react'
import { Lock } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { PixelSceneCanvas } from '../student/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../student/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../student/pixelCards/palette'
import { TeacherAvatar } from '../student/TeacherAvatar'
import { EverythingGlyph, SubjectGlyph } from '../student/Glyphs'
import { isEarned, type AccoladePocket } from './accoladePockets'

/** How many cards stand up out of a pocket. */
const PEEKING = 3
/** Where each card leans, for one, two or three of them. */
const LEANS: readonly (readonly string[])[] = [[], ['solo'], ['two-left', 'two-right'], ['left', 'mid', 'right']]

/** The pockets. `focusId` is the pocket just closed: the keyboard goes back to it. */
export function AccoladePocketGrid({
  pockets,
  dark,
  focusId,
  onOpen,
}: {
  pockets: readonly AccoladePocket[]
  dark: boolean
  focusId: string | null
  onOpen: (pocket: AccoladePocket) => void
}) {
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const back = Array.from(grid.current?.querySelectorAll<HTMLElement>('[data-pocket]') ?? []).find(el => el.dataset.pocket === focusId)
    back?.focus()
    // Only when the pockets come back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div ref={grid} className="sx-acc-pockets" data-testid="accolades-pockets-grid">
      {pockets.map(pocket => (
        <Pocket key={pocket.id} pocket={pocket} dark={dark} onOpen={() => onOpen(pocket)} />
      ))}
    </div>
  )
}

/** A pouch in the class's colour. The cards behind its lip fan out under the mouse. */
function Pocket({ pocket, dark, onOpen }: { pocket: AccoladePocket; dark: boolean; onOpen: () => void }) {
  const pair = COURSE_HUE_LINE_COLORS[pocket.hue]
  const peeking = pocket.courses.slice(0, PEEKING)
  const count = `${pocket.earned} of ${pocket.courses.length} earned`
  return (
    <button
      type="button"
      className="sx-acc-pocket"
      data-past={pocket.kind === 'past' || undefined}
      data-pocket={pocket.id}
      data-testid={`accolades-pocket-${pocket.id}`}
      aria-label={[pocket.title, pocket.subtitle, count].filter(Boolean).join(', ')}
      style={{ '--pkt-l': pair.light, '--pkt-d': pair.dark } as CSSProperties}
      onClick={onOpen}
    >
      <span className="sx-acc-pocket-back" />
      <span className="sx-acc-pocket-fan">
        {peeking.map((course, index) => (
          <span
            key={course.id}
            className="sx-acc-peek"
            data-lean={LEANS[peeking.length]![index]}
            data-earned={isEarned(course) || undefined}
          >
            <PixelSceneCanvas
              scene={sceneIdForCourse(course.id)}
              hue={course.cover.hue as SyntaxHue}
              dark={dark}
              portrait={true}
              staticOnly={true}
            />
            {!isEarned(course) && (
              <span className="sx-acc-peek-lock">
                <Lock size={14} strokeWidth={2.5} />
              </span>
            )}
          </span>
        ))}
      </span>
      <span className="sx-acc-pocket-front">
        <span className="sx-acc-pocket-mark">
          {pocket.teacher ? (
            <TeacherAvatar avatar={pocket.teacher.avatar} name={pocket.teacher.name} size={40} />
          ) : pocket.kind === 'subject' ? (
            <SubjectGlyph subject={pocket.title} size={22} />
          ) : (
            <EverythingGlyph size={22} />
          )}
        </span>
        <span className="sx-acc-pocket-words">
          <span className="sx-acc-pocket-title">{pocket.title}</span>
          {pocket.subtitle && <span className="sx-acc-pocket-sub">{pocket.subtitle}</span>}
        </span>
        {/* Up to three cards stand there to be seen; only a fuller pocket needs the number. */}
        {pocket.courses.length > PEEKING && (
          <span className="sx-acc-pocket-tally">
            {pocket.earned}/{pocket.courses.length}
          </span>
        )}
      </span>
    </button>
  )
}
