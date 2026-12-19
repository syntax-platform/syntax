import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import type { AccountMode } from '../account/accountState'
import { logInfo, logWarn } from '../core/log'
import { schoolIsOn } from '../core/schoolSwitch'
import { AddClassSheet } from '../deprecated/school/AddClassSheet'
import { Part, Slot } from '../slots/Part'
import type { HomeIslandModel } from '../slots/targets'
import { Island } from '../ui/island'
import { LoadingBlock } from '../ui/loading'
import { StateBlock } from '../ui/state'
import { DEMO_SCHOOLS } from '../student/demoData'
import { installOfficialCourseById } from '../courses/installCourse'
import { setStudentMode } from '../student/studentStore'
import { HomeDue } from './HomeDue'
import { HomeLead } from './HomeLead'
import { HomeWelcome } from './HomeWelcome'
import { usePhone } from '../ui/useMedia'
import { HomeInvite } from './HomeInvite'
import { HomeBoard } from './HomeBoard'
import { setHomeEditing, useHomeEditing } from './homeEditing'
import { HomeMore } from './HomeMore'
import { useHomeLayout, welcomeFills, type HomeCard } from './homeLayout'
import { HomeProgress } from './HomeProgress'
import { HomeStart } from './HomeStart'
import { LessonPicker } from './LessonPicker'
import { isCourseInProgress, siteCourseToHomeItem } from './homeData'
import { useHome, type HomeStateFixture } from './useHome'
import { useOpenLesson } from './useOpenLesson'
import './home.css'

export type { HomeStateFixture } from './useHome'

export interface HomePageProps {
  firstName: string | null
  signedIn: boolean
  accountMode?: AccountMode
  onNavigate: (path: string) => void
  fixture?: HomeStateFixture
  samplesOverride?: boolean
  showSema?: boolean
}

const stopEditing = () => setHomeEditing(false, 'home')

/**
 * Home answers one question: what do I do now. The lesson to do next. With My School
 * the next lesson is your class's and what else is due stands beside it; On My Own it is the lesson you were in,
 * and School is mentioned once as the recommended way. A new account sees the same Home: a first lesson to
 * start where Next Up will be, and the ways to begin under it.
 */
export function HomePage({
  firstName: accountName,
  signedIn: hasAccount,
  accountMode,
  onNavigate,
  fixture,
  samplesOverride,
  showSema = true,
}: HomePageProps) {
  const firstName = fixture?.firstName !== undefined ? fixture.firstName : accountName
  const signedIn = fixture?.signedIn ?? hasAccount
  const home = useHome({ fixture, signedIn, samples: samplesOverride })
  const openLesson = useOpenLesson(onNavigate, fixture?.openLessonShouldFail)
  const [sheet, setSheet] = useState<'join' | 'pick' | null>(null)
  const editing = useHomeEditing()
  const layout = useHomeLayout()
  const isPhone = usePhone()
  // Leaving Home ends Edit Home, so it is never open behind another page (Home stays mounted there).
  const [path] = useLocation()
  useEffect(() => {
    if (path !== '/') stopEditing()
  }, [path])
  const { plan, status, school } = home

  const model = useMemo<HomeIslandModel>(
    () => ({
      courseCount: home.installed.length,
      inProgressCount: home.installed.filter(isCourseInProgress).length,
      signedIn,
      firstName,
      offline: home.offline,
      isLoading: status === 'loading',
      onNavigate,
    }),
    [home.installed, signedIn, firstName, home.offline, status, onNavigate],
  )

  const addLessons = (ids: string[]) => {
    const missed = ids.filter(id => !installOfficialCourseById(id))
    logInfo('home', 'home.lessons_picked', `Added ${ids.length - missed.length} lessons from Home.`, { courseIds: ids })
    if (missed.length > 0) logWarn('home', 'home.lessons_not_added', 'Some lessons could not be added.', { courseIds: missed })
  }

  const known = signedIn && firstName
  const greeting = plan.firstVisit
    ? known ? `Welcome, ${firstName}` : 'Welcome to Syntax'
    : known ? `Welcome Back, ${firstName}` : 'Welcome Back'

  // A new account's Home: one lesson to start where Next Up will be, and the ways to begin under it.
  const firstCourse = status === 'empty' && !schoolIsOn() ? home.lessonsToAdd[0] : undefined
  const firstLesson = firstCourse ? siteCourseToHomeItem(firstCourse, false) : null

  // The whole Board shows once there is something to show, a new account's first lesson included.
  const board = status === 'ready' || status === 'finished' || Boolean(firstLesson)
  const quietLine =
    home.note ??
    (firstLesson ? 'Your first lesson is ready when you are.' : plan.firstVisit && school ? school.name : 'Pick up where you left off.')

  const due = school && status === 'ready' && plan.due.length > 0
  const going = status === 'ready' || status === 'finished'
  const invite = going && !school && schoolIsOn()

  const lead = () => {
    if (status === 'loading') return <LoadingBlock height={300} label="Loading your next lesson" testId="home-loading" />
    if (status === 'failed') {
      return (
        <StateBlock
          art="failed"
          role="alert"
          title="Your Lessons Didn't Load"
          description="Nothing is lost. They are still saved on this device."
          primaryAction={{ label: 'Try Again', onClick: home.retry }}
          secondaryAction={{ label: 'Open Your Library', onClick: () => onNavigate('/library') }}
          testId="home-state-load-error"
        />
      )
    }
    if (firstLesson) {
      return <HomeLead lead={{ course: firstLesson, assignment: null, unavailable: false }} eyebrow="Start Here" onOpen={() => openLesson(firstLesson)} onRetry={home.retry} />
    }
    if (status === 'empty') {
      return (
        <HomeStart
          mode={home.mode}
          school={school ?? DEMO_SCHOOLS[0]!}
          inSchool={school !== null}
          onJoin={() => setSheet('join')}
          onPick={() => setSheet('pick')}
        />
      )
    }
    if (!plan.lead) {
      return (
        <StateBlock
          compact
          title="You've Finished Every Lesson You Have"
          description="Revisit any finished lesson anytime, or add a new one."
          primaryAction={{ label: 'Add a Lesson', onClick: () => onNavigate('/settings/community'), testId: 'home-all-finished-add' }}
          testId="home-state-all-finished-none"
        />
      )
    }
    const { course } = plan.lead
    return <HomeLead lead={plan.lead} onOpen={() => openLesson(course)} onRetry={home.retry} />
  }

  const cards: Record<HomeCard, ReactNode> = {
    welcome: (
      <Part id="home.welcome@1" model={model}>
        <HomeWelcome greeting={greeting} line={quietLine} showSema={showSema} waiting={status !== 'ready'} fills={board && !isPhone && welcomeFills(layout.layout)} onEdit={board ? () => setHomeEditing(true, 'greeting') : undefined} />
      </Part>
    ),
    progress: due ? (
      <Island as="div" className="sx-home-side">
        <HomeDue rows={plan.due} schoolPath={`/school/${encodeURIComponent(school.id)}`} onNavigate={onNavigate} onOpenLesson={openLesson} />
      </Island>
    ) : invite ? (
      <Island className="sx-home-side" aria-label="Learn With Your School">
        <HomeInvite
          school={home.pausedSchool}
          onJoin={() => {
            if (!home.pausedSchool) return setSheet('join')
            setStudentMode('school')
            logInfo('home', 'home.school_resumed', 'Switched back to learning with a school from Home.')
          }}
        />
      </Island>
    ) : (
      <HomeProgress samples={fixture ? false : samplesOverride} onOpenProfile={() => onNavigate('/profile')} />
    ),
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
    <div data-testid="page-home" data-account={accountMode ?? (signedIn ? 'signed-in' : 'signed-out')} data-state={status}>
      {/* The Board (owner, 2026-12-13, brought back 2026-12-19): one screen that never scrolls (DECISIONS N87). */}
      {board ? (
        <HomeBoard cards={cards} home={layout} editing={editing} onDone={stopEditing} />
      ) : (
        <div className="sx-home-board is-alone">
          {cards.welcome}
          {cards.lead}
        </div>
      )}
      <Slot id="home.islands@1" model={model} />
      <Slot id="home.end@1" model={{}} />

      <AddClassSheet
        open={sheet === 'join'}
        initialSchoolId={school?.id ?? null}
        showSema={showSema}
        onClose={() => setSheet(null)}
        onAdded={() => setSheet(null)}
      />
      <LessonPicker
        open={sheet === 'pick'}
        lessons={home.lessonsToAdd}
        onClose={() => setSheet(null)}
        onBrowseAll={() => {
          setSheet(null)
          onNavigate('/settings/community')
        }}
        onAdd={ids => {
          setSheet(null)
          addLessons(ids)
        }}
      />
    </div>
  )
}
