import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from 'react'
import { Compass, LibraryBig, PenLine, type LucideIcon } from 'lucide-react'
import { SyntaxLogo } from '../components/SyntaxLogo'
import { useShownTheme } from '../core/theme/colorMode'
import { routePreloadProps } from '../frame/routePreload'
import { CourseGround, courseColorVars, LessonSteps } from '../home/HomeDecor'
import { isCourseFinished, isCourseInProgress, siteCourseToHomeItem, type HomeCourseItem } from '../home/homeData'
import { useHome } from '../home/useHome'
import { lessonPath, useOpenLesson } from '../home/useOpenLesson'
import { LessonObject, LessonPicture } from '../pixelCards/LessonTile'
import { dipKey } from '../ui/key'
import { usePrefersReducedMotion } from '../ui/useMedia'
import { useOverlayPresence } from '../ui/overlayPresence'
import { SignInArt } from '../welcome/SignInArt'
import { dampContinuously } from '../library/player/physics'
import { keyTowards, placeHomeKeys, type Direction, type KeyBox } from './homeKeys'
import './shellHome.css'

export interface ShellHomeProps {
  open: boolean
  signedIn: boolean
  onNavigate: (path: string) => void
}

const LIBRARY = '/library'
const PLACES: ReadonlyArray<{ id: string; label: string; line: string; path: string; icon: LucideIcon; press: string }> = [
  { id: 'community', label: 'Community', line: 'Browse & Share', path: '/settings/community', icon: Compass, press: '2' },
  { id: 'create', label: 'Create', line: 'Build a Course', path: '/create', icon: PenLine, press: '3' },
]

const ARROWS: Record<string, Direction> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }

/** Home stays open once it has been opened, so coming back from a lesson never asks for the S again. */
let openedBefore = false

export function resetShellHomeForTest(): void {
  openedBefore = false
}

/**
 * Home in the full-screen Syntax: the sign-in pixel worlds, and the S on its key. Pressing the S sends it aside and deals
 * the other keys out from behind it, and pressing it again, or the same spot, goes on to the Library, as osu!'s logo goes on
 * to its songs. The pixel world behind and Escape put the keys back.
 */
export function ShellHome({ open, ...rest }: ShellHomeProps) {
  const presence = useOverlayPresence<HTMLDivElement>(open, 460)
  if (!presence.present) return null
  return (
    <div
      ref={presence.setNode}
      className="sx-shell-home"
      data-state={presence.state}
      inert={!open || undefined}
      data-testid="shell-home"
      onAnimationEnd={presence.onAnimationEnd}
    >
      <HomeStage active={open} {...rest} />
    </div>
  )
}

function useWindowSize() {
  const read = () => ({ width: window.innerWidth, height: window.innerHeight })
  const [size, setSize] = useState(read)
  useLayoutEffect(() => {
    const update = () => setSize(read())
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return size
}

/** How far the world moves, as part of the window: osu!'s ParallaxContainer has the same 2% for its menu. */
const DRIFT = 0.02

/** The world drifts against a mouse and settles; nothing runs while the pointer rests. */
function useDrift(target: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    if (!on) return
    const at = { x: 0, y: 0 }
    const to = { x: 0, y: 0 }
    let raf = 0
    let last = 0
    const step = (now: number) => {
      const elapsed = last ? Math.min(64, now - last) : 16
      last = now
      at.x = dampContinuously(at.x, to.x, 110, elapsed)
      at.y = dampContinuously(at.y, to.y, 110, elapsed)
      const settled = Math.abs(at.x - to.x) + Math.abs(at.y - to.y) < 0.05
      if (target.current) target.current.style.transform = `translate3d(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px, 0)`
      raf = settled ? 0 : requestAnimationFrame(step)
      if (settled) last = 0
    }
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      to.x = (0.5 - event.clientX / window.innerWidth) * window.innerWidth * DRIFT * 2
      to.y = (0.5 - event.clientY / window.innerHeight) * window.innerHeight * DRIFT * 2
      if (!raf) raf = requestAnimationFrame(step)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [target, on])
}

function HomeStage({ active, signedIn, onNavigate }: { active: boolean; signedIn: boolean; onNavigate: (path: string) => void }) {
  const dark = useShownTheme() === 'dark'
  const home = useHome(signedIn)
  const openLesson = useOpenLesson(onNavigate)
  const [dealt, setDealt] = useState(openedBefore)
  const { width, height } = useWindowSize()
  const root = useRef<HTMLDivElement>(null)
  const logo = useRef<HTMLButtonElement>(null)
  const drift = useRef<HTMLDivElement>(null)
  const still = usePrefersReducedMotion()
  useDrift(drift, active && !still)

  /** Counts presses of the S, so each one plays its spring from the start. */
  const [hits, setHits] = useState(0)
  const deal = useCallback((next: boolean) => {
    openedBefore = next
    setDealt(next)
    setHits(count => count + 1)
  }, [])

  const { plan, status } = home
  const first = status === 'empty' ? home.lessonsToAdd[0] : undefined
  const lead: HomeCourseItem | null = plan.lead?.course ?? (first ? siteCourseToHomeItem(first, false) : null)
  const others = useMemo(
    () => plan.courses.filter(course => course.id !== lead?.id && !isCourseFinished(course)).slice(0, 4),
    [plan.courses, lead?.id],
  )
  const at = placeHomeKeys(width, height, PLACES.length, others.length)
  const recent = others.slice(0, at.recent.length)
  const boxes = [at.library, ...at.places, at.lead, ...at.recent]
  const leadKey = PLACES.length + 1
  const shelf = [...(lead ? [lead] : []), ...others].slice(0, 3)

  const keyAt = (index: number) => root.current?.querySelector<HTMLElement>(`[data-home-key="${index}"]`) ?? null

  const latest = useRef({ dealt, boxes, deal, onNavigate, active })
  latest.current = { dealt, boxes, deal, onNavigate, active }
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { dealt, boxes, deal, onNavigate, active } = latest.current
      if (!active || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      // Keys belong to Home only when nothing else, such as a menu or the search, holds the focus.
      if (target && target !== document.body && !root.current?.contains(target)) return
      if (document.querySelector('[role="dialog"], [role="menu"]')) return
      const go = ARROWS[event.key]
      const focused = target?.closest<HTMLElement>('[data-home-key]')
      if (!dealt) {
        if (go || event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          dipKey(logo.current)
          deal(true)
          requestAnimationFrame(() => keyAt(0)?.focus({ preventScroll: true }))
        }
      } else if (go) {
        event.preventDefault()
        const from = focused ? Number(focused.dataset.homeKey) : -1
        keyAt(from < 0 ? 0 : keyTowards(boxes, from, go))?.focus({ preventScroll: true })
        return
      } else if (event.key === 'Enter' && !focused && target !== logo.current) {
        event.preventDefault()
        keyAt(0)?.click()
      } else if (event.key === 'Escape') {
        event.preventDefault()
        logo.current?.focus({ preventScroll: true })
        deal(false)
      }
      const place = event.key === '1' ? LIBRARY : PLACES.find(item => item.press === event.key)?.path
      if (place) {
        event.preventDefault()
        onNavigate(place)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const middle = { x: at.logo.x + at.logo.w / 2 + at.logoRest.x, y: at.logo.y + at.logo.h / 2 + at.logoRest.y }
  /** Where a key stands, and how far it is from there to its waiting place behind the S. */
  const stand = (box: KeyBox, order: number) =>
    ({
      left: box.x,
      top: box.y,
      width: box.w,
      height: box.h,
      '--back-x': `${middle.x - (box.x + box.w / 2)}px`,
      '--back-y': `${middle.y - (box.y + box.h / 2)}px`,
      '--back-scale': Math.min(1, (at.logo.w * at.logoRest.scale * 0.7) / Math.max(box.w, box.h)),
      '--order': order,
    }) as CSSProperties

  const plainPress = (event: MouseEvent, act: () => void) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    act()
  }

  return (
    <div ref={root} className="sx-home-stage" data-dealt={dealt || undefined} data-phone={at.phone || undefined}>
      <h1 className="sx-sr-only">Home</h1>
      <div className="sx-home-art" aria-hidden="true" onClick={() => deal(!dealt)}>
        <div ref={drift} className="sx-home-drift">
          <SignInArt dark={dark} bare />
        </div>
      </div>

      <nav className="sx-home-keys" aria-label="Syntax" inert={!dealt || undefined}>
        <a
          href={LIBRARY}
          className="sx-hk is-library"
          style={stand(at.library, 0)}
          data-home-key={0}
          data-testid="shell-home-library"
          {...routePreloadProps(LIBRARY)}
          onClick={event => plainPress(event, () => onNavigate(LIBRARY))}
        >
          <Raised>
            <kbd className="sx-hk-press" aria-hidden="true">1</kbd>
            <span className="sx-hk-shelf" aria-hidden="true">
              {shelf.map((course, index) => (
                <span key={course.id} className="sx-hk-card" style={{ ...courseColorVars(course.hue), '--at': index - (shelf.length - 1) / 2 } as CSSProperties}>
                  <LessonObject lesson={course} />
                </span>
              ))}
            </span>
            <span className="sx-hk-library-words">
              <LibraryBig className="sx-hk-icon" strokeWidth={1.9} aria-hidden="true" />
              <span className="sx-hk-label">Library</span>
              {plan.courses.length > 0 && <span className="sx-hk-line">{plan.courses.length === 1 ? '1 Course' : `${plan.courses.length} Courses`}</span>}
            </span>
          </Raised>
        </a>

        {lead ? (
          <a
            href={lessonPath(lead)}
            className="sx-hk is-lead"
            style={{ ...courseColorVars(lead.hue), ...stand(at.lead, leadKey) }}
            data-home-key={leadKey}
            data-testid="shell-home-lead"
            aria-label={`${leadWord(lead)} ${lead.nextLessonTitle}. ${lead.name}, lesson ${lead.nextLessonNumber} of ${lead.totalLessons}.`}
            {...routePreloadProps(lessonPath(lead))}
            onClick={event => plainPress(event, () => openLesson(lead))}
          >
            <Raised>
              <CourseGround courseId={lead.id} />
              <LessonObject lesson={lead} className="sx-hk-object" />
              <span className="sx-hk-lead-words">
                <span className="sx-hk-eyebrow">{status === 'empty' ? 'Start Here' : leadWord(lead)}</span>
                <span className="sx-hk-title">{lead.nextLessonTitle}</span>
                <span className="sx-hk-line">{lead.name}</span>
                <span className="sx-hk-steps">
                  <LessonSteps total={lead.totalLessons} done={lead.completedLessons} />
                </span>
              </span>
            </Raised>
          </a>
        ) : (
          <button
            type="button"
            className="sx-hk is-empty"
            style={stand(at.lead, leadKey)}
            data-home-key={leadKey}
            data-testid="shell-home-lead"
            onClick={() => onNavigate('/settings/community')}
          >
            <Raised>
              <span className="sx-hk-title">{home.waiting ? 'Loading Your Courses' : status === 'finished' ? 'You Finished Everything' : 'Find Your First Course'}</span>
              <span className="sx-hk-line">{home.waiting ? 'One moment.' : 'See what others have made.'}</span>
            </Raised>
          </button>
        )}

        {PLACES.map((place, index) => (
          <a
            key={place.id}
            href={place.path}
            className="sx-hk is-place"
            data-place={place.id}
            style={stand(at.places[index]!, index + 1)}
            data-home-key={index + 1}
            data-testid={`shell-home-${place.id}`}
            {...routePreloadProps(place.path)}
            onClick={event => plainPress(event, () => onNavigate(place.path))}
          >
            <Raised>
              <kbd className="sx-hk-press" aria-hidden="true">{place.press}</kbd>
              <place.icon className="sx-hk-icon" strokeWidth={1.9} aria-hidden="true" />
              <span className="sx-hk-place-words">
                <span className="sx-hk-label">{place.label}</span>
                <span className="sx-hk-line">{place.line}</span>
              </span>
            </Raised>
          </a>
        ))}

        {recent.map((course, index) => (
          <a
            key={course.id}
            href={lessonPath(course)}
            className="sx-hk is-recent"
            style={{ ...courseColorVars(course.hue), ...stand(at.recent[index]!, leadKey + index + 1) }}
            data-home-key={leadKey + index + 1}
            data-testid={`shell-home-course-${course.id}`}
            aria-label={`${leadWord(course)} ${course.nextLessonTitle}, ${course.name}`}
            {...routePreloadProps(lessonPath(course))}
            onClick={event => plainPress(event, () => openLesson(course))}
          >
            <Raised>
              <LessonPicture lesson={course} className="sx-hk-picture" />
              <span className="sx-hk-words">
                <span className="sx-hk-name">{course.nextLessonTitle}</span>
                <span className="sx-hk-line">{course.name}</span>
              </span>
            </Raised>
          </a>
        ))}
      </nav>

      <button
        ref={logo}
        type="button"
        className="sx-home-logo"
        style={
          {
            left: at.logo.x,
            top: at.logo.y,
            '--logo-size': `${at.logo.w}px`,
            '--rest-x': `${at.logoRest.x}px`,
            '--rest-y': `${at.logoRest.y}px`,
            '--rest-scale': at.logoRest.scale,
          } as CSSProperties
        }
        aria-label={dealt ? 'Open Library' : 'Open Menu'}
        aria-expanded={dealt}
        data-testid="shell-home-logo"
        onClick={() => {
          if (!dealt) return deal(true)
          setHits(count => count + 1)
          onNavigate(LIBRARY)
        }}
      >
        {hits > 0 && <span key={`wave-${hits}`} className="sx-home-logo-wave" aria-hidden="true" />}
        <span className="sx-home-logo-pop">
          <span key={hits} className="sx-home-logo-hit" data-hit={hits > 0 || undefined}>
            <SyntaxLogo />
          </span>
        </span>
      </button>
    </div>
  )
}

function leadWord(course: HomeCourseItem): string {
  return isCourseInProgress(course) ? 'Continue' : 'Start'
}

/** A face on its side: the side stands still and the face goes down over it. */
function Raised({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="sx-hk-side" aria-hidden="true" />
      <span className="sx-hk-pop">
        <span className="sx-hk-face">{children}</span>
      </span>
    </>
  )
}
