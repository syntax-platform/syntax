import { memo, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from 'react'
import { openHome, useHomeOpen } from '../shell/place'
import { moving } from '../shell/travel'
import { PLACES } from '../shell/placeList'
import { prefersReducedMotion } from '../core/theme/reducedMotion'
import { Part, Slot } from '../slots/Part'
import { Arrive } from '../ui/loading'
import { quietFocus } from '../ui/quietFocus'
import { siteCourseToHomeItem } from './homeData'
import { HomeCourses } from './HomeCourses'
import { HomeLead } from './HomeLead'
import { HomeProgress } from './HomeProgress'
import { useHome } from './useHome'
import { useOpenLesson } from './useOpenLesson'
import './home.css'

const theMark = () => document.querySelector<HTMLElement>('.sx-home-mark')

/** The hills stand this far above the ground's edge, so a little green always shows. */
const HILLS = 30

/** Tells the landscape where the ground begins, and it stands its hills there (world.css). */
function useRidge(root: RefObject<HTMLElement | null>, apart: boolean): void {
  useLayoutEffect(() => {
    const ground = root.current?.querySelector<HTMLElement>('.sx-home-ground')
    // On the land itself and nowhere above it: whatever is written there, everything below it has its styles worked out again.
    const land = root.current?.closest('.sx-shell')?.querySelector<HTMLElement>('.sx-world-land')
    if (!ground || !land) return
    if (!apart) return void land.style.removeProperty('--home-ridge')
    const place = () => land.style.setProperty('--home-ridge', `${ground.offsetTop - HILLS}px`)
    place()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(place)
    watch.observe(root.current!)
    watch.observe(ground)
    return () => watch.disconnect()
  }, [root, apart])
}

export interface HomeProps {
  open: boolean
  signedIn: boolean
  firstName: string | null
  onNavigate: (path: string) => void
}

/**
 * Home: the landscape and the S. Pressed, the S comes apart, its two halves stand either side of the places, and the
 * ground rises with your courses on it. Pressed again, or with the arrow, Escape or the land, it goes back the way it came.
 */
export function Home({ open, signedIn, firstName, onNavigate }: HomeProps) {
  // Made the first time it is opened, and there from then on.
  const [there, setThere] = useState(open)
  if (open && !there) setThere(true)
  if (!there) return null
  return (
    <div
      className="sx-home"
      data-state={open ? 'open' : 'away'}
      inert={!open || undefined}
      data-testid="page-home"
    >
      <HomeStage active={open} onNavigate={onNavigate}><HomeInside signedIn={signedIn} firstName={firstName} onNavigate={onNavigate} /></HomeStage>
    </div>
  )
}

function HomeStage({ active, onNavigate, children }: Pick<HomeProps, 'onNavigate'> & { active: boolean; children: ReactNode }) {
  const shownOpen = useHomeOpen()
  // While Home is being left for a page it stays as it was. Every way to it but the S leads to an open one.
  const [apart, setApart] = useState(shownOpen || !active)
  if (active && apart !== shownOpen) setApart(shownOpen)
  const root = useRef<HTMLDivElement>(null)
  // The keyboard goes with what was closed: it would otherwise be left on something that is out of reach.
  useEffect(() => {
    const at = document.activeElement
    if (active && !apart && at && at !== document.body && (root.current?.contains(at) || at.closest('.sx-places'))) quietFocus(theMark())
  }, [active, apart])

  useRidge(root, apart)

  const was = useRef(apart)
  useLayoutEffect(() => {
    if (active && was.current !== apart && !prefersReducedMotion()) moving(380)
    was.current = apart
  }, [active, apart])

  const latest = useRef({ apart, active, onNavigate })
  latest.current = { apart, active, onNavigate }
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { apart, active, onNavigate } = latest.current
      const el = root.current
      if (!el || !active || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target instanceof Element ? event.target : null
      // Keys belong to Home only when nothing else, such as a menu or the search, holds the focus.
      if (target && target !== document.body && !el.contains(target) && !target.closest('.sx-shell-start, .sx-dock')) return
      if (document.querySelector('[role="dialog"], [role="menu"]')) return
      const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
      const stops = () => [...document.querySelectorAll<HTMLElement>('.sx-dock .sx-place, .sx-home-lead, .sx-home-ground :is(a, button)')]
      const place = PLACES[Number(event.key) - 1]
      if (place) onNavigate(place.path)
      else if (!apart && (step || event.key === 'Enter' || event.key === ' ')) {
        openHome(true)
        requestAnimationFrame(() => stops()[0]?.focus({ preventScroll: true }))
      } else if (step) {
        const all = stops()
        const from = all.indexOf(document.activeElement as HTMLElement)
        all[from < 0 ? 0 : Math.max(0, Math.min(all.length - 1, from + step))]?.focus()
      } else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div ref={root} className="sx-home-stage" data-apart={apart || undefined} data-testid="home-stage">
      <h1 className="sx-sr-only">Home</h1>
      <div className="sx-home-scroll" inert={!apart || undefined}>
        {children}
      </div>
    </div>
  )
}

/** What stands on Home. How open Home is changes nothing in it, so opening, closing and leaving Home never draw it again. */
const HomeInside = memo(function HomeInside({ signedIn, firstName, onNavigate }: Omit<HomeProps, 'open'>) {
  const home = useHome(signedIn)
  const openLesson = useOpenLesson(onNavigate)
  const { plan, status } = home
  const first = status === 'empty' ? home.lessonsToAdd[0] : undefined
  const lead = plan.lead ?? (first ? { course: siteCourseToHomeItem(first, false) } : null)
  const others = status === 'empty'
    ? home.lessonsToAdd.slice(1).map(course => siteCourseToHomeItem(course, false))
    : plan.courses.filter(course => course.id !== lead?.course.id)
  const model = {
    courseCount: home.installed.length,
    inProgressCount: home.installed.filter(course => course.completedLessons > 0 && course.completedLessons < course.totalLessons).length,
    signedIn,
    firstName,
    offline: home.offline,
    isLoading: home.state === 'coming',
    onNavigate,
  }

  return (
    <>
        <div className="sx-home-first" data-status={home.state === 'here' ? status : home.state} data-testid="home-first" onClick={(event: MouseEvent) => event.target === event.currentTarget && openHome(false)}>
          <Part id="home.lead@1" model={model}>
            <Arrive state={home.state} onTryAgain={home.refresh} label="Loading Your Courses" testId="home-waiting" shape={<div className="sx-home-lead is-waiting" />}>{lead ? (
              <HomeLead lead={lead} eyebrow={first ? 'Start Here' : undefined} onOpen={() => openLesson(lead.course)} />
            ) : (
              <button type="button" className="sx-home-lead is-done" data-testid="home-all-finished" onClick={() => onNavigate('/community')}>
                <strong><span data-line="words">You Finished Everything</span></strong>
                <span>Find your next course</span>
              </button>
            )}</Arrive>
          </Part>
          <Slot id="home.after-lead@1" model={{}} />
        </div>
        <div className="sx-home-ground">
          <div className="sx-home-ground-in">
            {home.state === 'here' && <HomeCourses courses={others} mine={status !== 'empty'} onOpen={openLesson} onNavigate={onNavigate} />}
            <HomeProgress onOpenProfile={() => onNavigate('/profile')} />
            <Slot id="home.islands@1" model={model} />
            <Slot id="home.end@1" model={{}} />
          </div>
        </div>
    </>
  )
})
