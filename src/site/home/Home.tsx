import { memo, useCallback, useEffect, useRef, useState, type MouseEvent } from 'react'
import { PLACES } from '../shell/placeList'
import { Part, Slot } from '../slots/Part'
import { useOverlayPresence } from '../ui/overlayPresence'
import { siteCourseToHomeItem } from './homeData'
import { HomeCourses } from './HomeCourses'
import { HomeLead } from './HomeLead'
import { HomeProgress } from './HomeProgress'
import { useFold } from './foldNotch'
import { HomeMark } from './HomeMark'
import { useHome } from './useHome'
import { useOpenLesson } from './useOpenLesson'
import './home.css'

export interface HomeProps {
  open: boolean
  signedIn: boolean
  firstName: string | null
  onNavigate: (path: string) => void
}

/** The S stays open once it has been opened, so coming back Home never asks for it again. */
let openedBefore = false

/**
 * Home: the landscape and the S. Pressed, the S comes apart, its two halves stand either side of the places, and the
 * ground rises with your courses on it. Pressed again, or with Escape, it all goes back the way it came.
 */
export function Home({ open, ...rest }: HomeProps) {
  const presence = useOverlayPresence<HTMLDivElement>(open, 620)
  const [opened, setOpened] = useState(open)
  if (open && !opened) setOpened(true)
  if (!opened) return null
  return (
    <div
      ref={presence.setNode}
      className="sx-home"
      data-state={presence.present ? presence.state : 'away'}
      inert={!open || undefined}
      data-testid="page-home"
      onAnimationEnd={presence.onAnimationEnd}
    >
      <HomeStage active={open} {...rest} />
    </div>
  )
}

const HomeStage = memo(function HomeStage({ active, signedIn, firstName, onNavigate }: Omit<HomeProps, 'open'> & { active: boolean }) {
  const home = useHome(signedIn)
  const openLesson = useOpenLesson(onNavigate)
  const [apart, setApart] = useState(openedBefore)
  const root = useRef<HTMLDivElement>(null)
  const mark = useRef<HTMLButtonElement>(null)
  const turn = useCallback((next: boolean) => {
    openedBefore = next
    setApart(next)
  }, [])

  useFold(root, apart)

  const latest = useRef({ apart, active, turn, onNavigate })
  latest.current = { apart, active, turn, onNavigate }
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { apart, active, turn, onNavigate } = latest.current
      const el = root.current
      if (!el || !active || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      // Keys belong to Home only when nothing else, such as a menu or the search, holds the focus.
      if (target && target !== document.body && !el.contains(target)) return
      if (document.querySelector('[role="dialog"], [role="menu"]')) return
      const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
      const stops = () => [...el.querySelectorAll<HTMLElement>('.sx-place, .sx-home-lead, .sx-home-ground a, .sx-home-ground button')]
      const place = PLACES[Number(event.key) - 1]
      if (place) onNavigate(place.path)
      else if (!apart && (step || event.key === 'Enter' || event.key === ' ')) {
        turn(true)
        requestAnimationFrame(() => stops()[0]?.focus({ preventScroll: true }))
      } else if (step) {
        const all = stops()
        const from = all.indexOf(document.activeElement as HTMLElement)
        all[from < 0 ? 0 : Math.max(0, Math.min(all.length - 1, from + step))]?.focus()
      } else if (apart && event.key === 'Escape') {
        mark.current?.focus({ preventScroll: true })
        turn(false)
      } else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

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
    isLoading: home.waiting,
    onNavigate,
  }

  return (
    <div ref={root} className="sx-home-stage" data-apart={apart || undefined} data-status={home.waiting ? 'waiting' : status} data-testid="home-stage">
      <h1 className="sx-sr-only">Home</h1>
      <HomeMark ref={mark} apart={apart} onTurn={turn} onNavigate={onNavigate} />
      <div className="sx-home-scroll" inert={!apart || undefined}>
        <div className="sx-home-first" onClick={(event: MouseEvent) => event.target === event.currentTarget && turn(false)}>
          <Part id="home.lead@1" model={model}>
            {home.waiting ? (
              <div className="sx-home-lead is-waiting" role="status" aria-label="Loading Your Courses" data-testid="home-waiting" />
            ) : lead ? (
              <HomeLead lead={lead} eyebrow={first ? 'Start Here' : undefined} onOpen={() => openLesson(lead.course)} />
            ) : (
              <button type="button" className="sx-home-lead is-done" data-testid="home-all-finished" onClick={() => onNavigate('/settings/community')}>
                <strong>You Finished Everything</strong>
                <span>Find your next course</span>
              </button>
            )}
          </Part>
          <Slot id="home.after-lead@1" model={{}} />
        </div>
        <div className="sx-home-ground">
          <div className="sx-home-ground-in">
            {!home.waiting && <HomeCourses courses={others} mine={status !== 'empty'} onOpen={openLesson} onNavigate={onNavigate} />}
            <HomeProgress onOpenProfile={() => onNavigate('/profile')} />
            <Slot id="home.islands@1" model={model} />
            <Slot id="home.end@1" model={{}} />
          </div>
        </div>
      </div>

    </div>
  )
})
