import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type TouchEvent } from 'react'
import { HoloCard } from './cards/HoloCard'
import { ALL_SCENES, type SceneMeta } from './cards/engine/scenes'
import type { SyntaxHue } from './cards/engine/palette'
import type { LibraryCourse } from './libraryModel'
import './cards/cards.css'

/*
 * The cards a person earned by finishing courses. A card is an award to look at, never the way
 * into a course: courses open from their tiles.
 */

const PIXEL_HUES: readonly string[] = ['blue', 'violet', 'amber', 'rose', 'green', 'teal', 'indigo', 'emerald', 'sky', 'orange', 'coral', 'plum']

function hashOf(text: string): number {
  let h = 0
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0
  return h
}

/** The card for one finished course: its own picture where one fits the course, its name and colour. */
export function cardForCourse(course: LibraryCourse): { meta: SceneMeta; hue: SyntaxHue } {
  const scene = ALL_SCENES.find(s => course.id.includes(s.id)) ?? ALL_SCENES[hashOf(course.id) % ALL_SCENES.length]!
  const hue = (PIXEL_HUES.includes(course.hue) ? course.hue : scene.defaultHue) as SyntaxHue
  const finished = course.finishedAt ? new Date(course.finishedAt) : null
  const meta: SceneMeta = {
    ...scene,
    title: course.name,
    classTag: course.subject ?? scene.classTag,
    school: course.author || 'Syntax',
    unlocked: true,
    earnedDate: finished
      ? `Earned ${finished.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`
      : 'Earned',
  }
  return { meta, hue }
}

export function useDarkTheme(): boolean {
  const read = () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark'
  const [dark, setDark] = useState(read)
  useEffect(() => {
    const observer = new MutationObserver(() => setDark(read()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])
  return dark
}

function circularOffset(idx: number, active: number, len: number): number {
  let d = idx - active
  while (d > len / 2) d -= len
  while (d < -len / 2) d += len
  return d
}

/** A fan of earned cards: swipe, scroll sideways, use the arrows, or press a side card to bring it forward. */
export function EarnedCardFan({ courses }: { courses: readonly LibraryCourse[] }) {
  const dark = useDarkTheme()
  const [active, setActive] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [dragDx, setDragDx] = useState(0)
  const touchRef = useRef<{ x: number; y: number; axis: 'x' | 'y' | null } | null>(null)
  const wheelRef = useRef(0)
  const cards = useMemo(() => courses.map(cardForCourse), [courses])
  const count = cards.length

  const step = (delta: number) => {
    setFlipped(false)
    setActive(i => (((i + delta) % count) + count) % count)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      step(1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      step(-1)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setFlipped(f => !f)
    }
  }

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const t = event.touches[0]
    if (t) touchRef.current = { x: t.clientX, y: t.clientY, axis: null }
  }
  const onTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchRef.current
    const t = event.touches[0]
    if (!start || !t) return
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (!start.axis && (Math.abs(dx) > 7 || Math.abs(dy) > 7)) start.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    if (start.axis === 'x') setDragDx(Math.max(-110, Math.min(110, dx)))
  }
  const onTouchEnd = () => {
    if (touchRef.current?.axis === 'x') {
      if (dragDx <= -28) step(1)
      else if (dragDx >= 28) step(-1)
    }
    touchRef.current = null
    setDragDx(0)
  }

  if (count === 0) return null
  const dragShift = dragDx / 90

  return (
    <div
      className="sx-lib-fan"
      tabIndex={0}
      role="group"
      aria-roledescription="carousel"
      aria-label={`Your cards, ${count}. Use Left and Right to move, Enter to turn a card over.`}
      onKeyDown={onKeyDown}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onWheel={event => {
        if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || Math.abs(event.deltaX) < 10) return
        const now = performance.now()
        if (now - wheelRef.current < 240) return
        wheelRef.current = now
        step(event.deltaX > 0 ? 1 : -1)
      }}
      data-testid="library-card-fan"
    >
      {cards.map(({ meta, hue }, idx) => {
        const raw = count > 1 ? circularOffset(idx, active, count) : 0
        const eff = raw + dragShift
        const abs = Math.abs(raw)
        const isFront = raw === 0
        const isSide = abs === 1
        const isBack = abs >= 2
        const x = isBack ? eff * 20 : eff * 74
        const y = isFront ? -10 : isSide ? 6 : 22
        const rot = isBack ? 0 : eff * 6
        const scale = isFront ? 1 : isSide ? 0.9 : 0.8
        return (
          <div
            key={`${meta.title}-${idx}`}
            className={`ps-fan-card sx-lib-fan-card${isFront ? ' is-front' : ''}`}
            style={{
              transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotateZ(${rot.toFixed(2)}deg) scale(${scale})`,
              opacity: abs > 2 ? 0 : isBack ? 0.6 : 1,
              zIndex: 10 - abs,
              transition: dragDx !== 0 ? 'none' : undefined,
            }}
            onClick={() => {
              if (!isFront) {
                setFlipped(false)
                setActive(idx)
              } else {
                setFlipped(f => !f)
              }
            }}
          >
            <HoloCard
              meta={meta}
              hueOverride={hue}
              dark={dark}
              forceUnlocked
              compact
              staticOnly={!isFront}
              flipped={isFront && flipped}
              maxTilt={isFront ? 8 : 0}
            />
          </div>
        )
      })}
    </div>
  )
}

/** The whole collection, for Profile: every earned card in rows. */
export function CardCollection({ courses }: { courses: readonly LibraryCourse[] }) {
  const dark = useDarkTheme()
  const ref = useRef<HTMLElement>(null)
  const earned = useMemo(
    () => courses.filter(c => c.totalLessons > 0 && c.completedLessons >= c.totalLessons),
    [courses],
  )
  useEffect(() => {
    if (window.location.hash.includes('show=cards')) ref.current?.scrollIntoView({ block: 'start' })
  }, [])
  return (
    <section ref={ref} className="sx-card-collection" aria-label="Your Cards" data-testid="profile-cards">
      <h2 className="sx-lib-section-title">Your Cards</h2>
      {earned.length === 0 ? (
        <p className="sx-lib-class-note">Finish a course to earn its card.</p>
      ) : (
        <ul className="sx-card-collection-grid" role="list">
          {earned.map(course => {
            const { meta, hue } = cardForCourse(course)
            return (
              <li key={course.id}>
                <HoloCard meta={meta} hueOverride={hue} dark={dark} forceUnlocked compact maxTilt={8} />
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
