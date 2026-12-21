import { SEMA_ON } from '../semaSwitch'
import { useEffect, useMemo, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import { Part, Slot } from '../slots/Part'
import type { HomeIslandModel } from '../slots/targets'
import { LoadingBlock } from '../ui/loading'
import { StateBlock } from '../ui/state'
import { HomeAnnouncement, useHomeAnnouncement } from './HomeAnnouncement'
import { HomeLead } from './HomeLead'
import { HomeWelcome } from './HomeWelcome'
import { usePhone } from '../ui/useMedia'
import { HomeBoard } from './HomeBoard'
import { HomeEditButton } from './HomeEditButton'
import { setHomeEditing, useHomeEditing } from './homeEditing'
import { HomeMore } from './HomeMore'
import { useHomeLayout, welcomeFills, type HomeCard } from './homeLayout'
import { HomeProgress } from './HomeProgress'
import { isCourseInProgress, siteCourseToHomeItem } from './homeData'
import { useHome } from './useHome'
import { useOpenLesson } from './useOpenLesson'
import './home.css'

export interface HomePageProps {
  firstName: string | null
  signedIn: boolean
  onNavigate: (path: string) => void
  showSema?: boolean
}

const stopEditing = () => setHomeEditing(false, 'home')

/**
 * Home answers one question: what do I do now. The lesson you were in, or a new account's first lesson to start,
 * where Next Up will be.
 */
export function HomePage({
  firstName,
  signedIn,
  onNavigate,
  showSema = SEMA_ON,
}: HomePageProps) {
  const home = useHome(signedIn)
  const openLesson = useOpenLesson(onNavigate)
  const editing = useHomeEditing()
  const layout = useHomeLayout()
  const announcement = useHomeAnnouncement()
  const isPhone = usePhone()
  // Leaving Home ends Edit Home, so it is never open behind another page (Home stays mounted there).
  const [path] = useLocation()
  useEffect(() => {
    if (path !== '/') stopEditing()
  }, [path])
  const { plan, status } = home

  const model = useMemo<HomeIslandModel>(
    () => ({
      courseCount: home.installed.length,
      inProgressCount: home.installed.filter(isCourseInProgress).length,
      signedIn,
      firstName,
      offline: home.offline,
      isLoading: false,
      onNavigate,
    }),
    [home.installed, signedIn, firstName, home.offline, onNavigate],
  )

  const known = signedIn && firstName
  const greeting = plan.firstVisit
    ? known ? `Welcome, ${firstName}` : 'Welcome to Syntax'
    : known ? `Welcome Back, ${firstName}` : 'Welcome Back'

  // A new account's Home: one lesson to start where Next Up will be.
  const firstCourse = status === 'empty' ? home.lessonsToAdd[0] : undefined
  const firstLesson = firstCourse ? siteCourseToHomeItem(firstCourse, false) : null

  // The whole Board shows once there is something to show, a new account's first lesson included.
  const board = status === 'ready' || status === 'finished' || Boolean(firstLesson)
  const quietLine =
    home.note ??
    (firstLesson ? 'Your first lesson is ready when you are.' : 'Pick up where you left off.')

  const lead = () => {
    if (home.waiting) return <LoadingBlock height={168} label="Loading your lessons" testId="home-waiting" />
    if (firstLesson) {
      return <HomeLead lead={{ course: firstLesson }} eyebrow="Start Here" onOpen={() => openLesson(firstLesson)} />
    }
    if (!plan.lead) {
      return (
        <StateBlock
          compact
          title="You've Finished Every Lesson You Have"
          description="Revisit any finished lesson anytime, or add a new one."
          primaryAction={{ label: 'Add a Course', onClick: () => onNavigate('/settings/community'), testId: 'home-all-finished-add' }}
          testId="home-state-all-finished-none"
        />
      )
    }
    const { course } = plan.lead
    return <HomeLead lead={plan.lead} onOpen={() => openLesson(course)} />
  }

  const cards: Record<HomeCard, ReactNode> = {
    welcome: (
      <Part id="home.welcome@1" model={model}>
        <HomeWelcome greeting={greeting} line={quietLine} showSema={showSema} waiting={status !== 'ready'} fills={board && !isPhone && welcomeFills(layout.layout)} />
      </Part>
    ),
    progress: <HomeProgress onOpenProfile={() => onNavigate('/profile')} />,
    lead: (
      <div className="sx-home-first">
        <Part id="home.lead@1" model={model}>{lead()}</Part>
        <Slot id="home.after-lead@1" model={{}} />
      </div>
    ),
    lessons: (
      <HomeMore
        courses={plan.courses.filter(course => course.id !== plan.lead?.course.id)}
        onOpen={openLesson}
        onNavigate={onNavigate}
      />
    ),
  }

  return (
    <div
      className={announcement ? 'sx-home has-announcement' : 'sx-home'}
      data-testid="page-home"
      data-state={home.waiting ? 'waiting' : status}
    >
      {announcement && <HomeAnnouncement announcement={announcement} />}
      {/* The Board (owner, 2026-12-13, brought back 2026-12-19): one screen that never scrolls (DECISIONS N87). */}
      <div className="sx-home-stage">
        {board ? (
          <HomeBoard cards={cards} home={layout} editing={editing} onDone={stopEditing} />
        ) : (
          <div className="sx-home-board is-alone">
            {cards.welcome}
            {cards.lead}
          </div>
        )}
      </div>
      {board && <HomeEditButton hidden={editing} />}
      <Slot id="home.islands@1" model={model} />
      <Slot id="home.end@1" model={{}} />
    </div>
  )
}
