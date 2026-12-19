import { useMemo, useState } from 'react'
import type { AccountMode } from '../account/accountState'
import { logInfo, logWarn } from '../core/log'
import { schoolIsOn } from '../core/schoolSwitch'
import { AddClassSheet } from '../school/AddClassSheet'
import { Part, Slot } from '../slots/Part'
import type { HomeIslandModel } from '../slots/targets'
import { Page } from '../ui/page'
import { LoadingBlock, StateBlock } from '../ui/state'
import { DEMO_SCHOOLS } from '../v3/demoData'
import { installOfficialCourseById } from '../v3/installCourse'
import { setStudentMode } from '../v3/studentStore'
import { HomeDue } from './HomeDue'
import { HomeLead } from './HomeLead'
import { HomeSema } from './HomeSema'
import { HomeInvite } from './HomeInvite'
import { HomeMore } from './HomeMore'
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

/**
 * Home answers one question: what do I do now. The lesson to do next. With My School
 * the next lesson is your class's and what else is due stands beside it; On My Own it is the lesson you were in,
 * and School is mentioned once as the recommended way. A new account sees the same Home, filled with a first
 * lesson to start and more beside it; pressing any of them adds it and opens it.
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

  // A new account's Home: the first lesson to start where Next Up will be, and more to start with under it.
  const starters = status === 'empty' && !schoolIsOn() ? home.lessonsToAdd.map(course => siteCourseToHomeItem(course, false)) : []
  const firstLesson = starters[0] ?? null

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
          primaryAction={{ label: 'Add a Lesson', onClick: () => onNavigate('/add'), testId: 'home-all-finished-add' }}
          testId="home-state-all-finished-none"
        />
      )
    }
    const { course } = plan.lead
    return <HomeLead lead={plan.lead} onOpen={() => openLesson(course)} onRetry={home.retry} />
  }

  return (
    <div data-testid="page-home" data-account={accountMode ?? (signedIn ? 'signed-in' : 'signed-out')} data-state={status}>
      <Page
        // Home is one screen: with lessons it fills the window and never scrolls (DECISIONS N87).
        className={(status === 'ready' && plan.lead) || firstLesson ? 'sx-home is-fit' : 'sx-home'}
        width={status === 'empty' && schoolIsOn() ? 'read' : 'full'}
        title={
          <Part id="home.welcome@1" model={model}>
            <span className="sx-home-greeting" data-testid="home-greeting">
              {showSema && <HomeSema lookingAtStateButton={status !== 'ready'} />}
              {greeting}
            </span>
          </Part>
        }
        lead={
          home.note ??
          (firstLesson
            ? 'Start with any lesson. Your place is kept.'
            : plan.firstVisit && school
              ? school.name
              : undefined)
        }
        sideAt="right"
        sideLabel={due ? 'Due Soon' : 'Learn With Your School'}
        side={
          due ? (
            <HomeDue
              rows={plan.due}
              schoolPath={`/school/${encodeURIComponent(school.id)}`}
              onNavigate={onNavigate}
              onOpenLesson={openLesson}
            />
          ) : invite ? (
            <HomeInvite
              school={home.pausedSchool}
              onJoin={() => {
                if (!home.pausedSchool) return setSheet('join')
                setStudentMode('school')
                logInfo('home', 'home.school_resumed', 'Switched back to learning with a school from Home.')
              }}
            />
          ) : undefined
        }
      >
        <div className="sx-home-first">
          <Part id="home.lead@1" model={model}>{lead()}</Part>
          <Slot id="home.after-lead@1" model={{}} />
        </div>
        <div className="sx-home-rest">
          {firstLesson && (
            <HomeMore
              title="More to Start With"
              courses={starters.slice(1)}
              onOpen={openLesson}
              onSeeAll={() => onNavigate('/library?view=community')}
            />
          )}
          {status === 'ready' && (
            <HomeMore
              courses={plan.courses.filter(course => course.id !== plan.lead?.course.id)}
              onOpen={openLesson}
              onSeeAll={() => onNavigate('/library')}
            />
          )}
          <Slot id="home.islands@1" model={model} />
          <Slot id="home.end@1" model={{}} />
        </div>
      </Page>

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
          onNavigate('/add')
        }}
        onAdd={ids => {
          setSheet(null)
          addLessons(ids)
        }}
      />
    </div>
  )
}
