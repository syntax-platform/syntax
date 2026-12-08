import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { logError, logInfo, logWarn } from '../log'
import { CourseCover } from '../components/CourseCover'
import { HomeSema } from '../home/HomeSema'
import { Slot } from '../slots/Part'
import { CourseCard } from '../ui/card'
import { Island } from '../ui/island'
import { LoadingBlock, StateBlock } from '../ui/state'
import {
  getWelcomeAlternativeCourses,
  getWelcomeFeaturedLesson,
  readWelcomePreviewOverride,
  startWelcomeFirstLesson,
  type WelcomeStateOverride,
} from './welcomeData'
import './welcome.css'

export interface WelcomePageProps {
  onNavigate: (path: string) => void
  onOpenSignIn: () => void
  isSignedIn: boolean
  isOfflineOverride?: boolean
  seenAgainFromSettings?: boolean
  stateOverride?: WelcomeStateOverride
  samplesOverride?: boolean
  showSema?: boolean
}

export function WelcomePage({
  onNavigate,
  onOpenSignIn,
  isSignedIn,
  isOfflineOverride,
  seenAgainFromSettings = false,
  stateOverride,
  samplesOverride,
  showSema = true,
}: WelcomePageProps) {
  const [retryCount, setRetryCount] = useState(0)
  const [recoveredFromOverride, setRecoveredFromOverride] = useState(false)
  const [browserOffline, setBrowserOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  )
  const loggedStateRef = useRef<string | null>(null)

  useEffect(() => {
    const onOffline = () => setBrowserOffline(true)
    const onOnline = () => setBrowserOffline(false)
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [])

  const preview = useMemo(() => readWelcomePreviewOverride(), [retryCount])
  const effectiveSignedIn = preview?.signedIn ?? isSignedIn
  const effectiveSeenAgain = seenAgainFromSettings || Boolean(preview?.seenAgain)

  const rawState: WelcomeStateOverride = recoveredFromOverride
    ? 'ready'
    : stateOverride ?? preview?.state ?? 'ready'
  const isOffline = isOfflineOverride ?? (rawState === 'offline' ? true : browserOffline)
  const effectiveState: WelcomeStateOverride =
    rawState === 'ready' && isOffline ? 'offline' : rawState

  const longNames = effectiveState === 'long-names'

  const featured = useMemo(
    () => getWelcomeFeaturedLesson({ longNames, samples: samplesOverride }),
    [longNames, samplesOverride, retryCount],
  )
  const alternatives = useMemo(
    () => getWelcomeAlternativeCourses({ longNames, samples: samplesOverride }),
    [longNames, samplesOverride, retryCount],
  )

  useEffect(() => {
    if (loggedStateRef.current === effectiveState) return
    loggedStateRef.current = effectiveState
    if (effectiveState === 'first-failed') {
      logError('welcome', 'welcome.first_course_failed', 'The first lesson failed to load on Welcome.')
    } else if (effectiveState === 'all-failed') {
      logError('welcome', 'welcome.catalog_failed', 'No courses could be loaded on Welcome.')
    } else if (effectiveState === 'offline') {
      logWarn('welcome', 'welcome.offline_first_visit', 'Offline on a first visit to Welcome.')
    }
  }, [effectiveState])

  const leadWord = featured?.alreadyStarted ? 'Continue' : 'Start'
  const leadAriaLabel = featured ? `${leadWord}, ${featured.lessonTitle}` : 'Add a course'

  function handleRetry() {
    setRecoveredFromOverride(true)
    setRetryCount(c => c + 1)
  }

  return (
    <div
      className="sx-welcome-page"
      aria-label="Welcome to Syntax"
      data-testid="page-welcome"
    >
      {effectiveSeenAgain && (
        <div className="sx-welcome-seen-again" data-testid="welcome-seen-again">
          <a
            href="#/settings"
            className="sx-welcome-back-settings sx-pressable"
            aria-label="Back to Settings"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate('/settings')
            }}
          >
            <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
            <span>Back to Settings</span>
          </a>
          <span className="sx-welcome-seen-note">This is what a newcomer sees.</span>
        </div>
      )}

      {/* Hello: headline aligns to the shared 720px column left edge on desktop (C22) */}
      <header className="sx-welcome-hello">
        <div className="sx-welcome-hello-text">
          <h1 className="sx-welcome-headline">Learn by doing.</h1>
          <p className="sx-welcome-sub">
            Short lessons where you work things out yourself. Free, and no account needed.
          </p>
        </div>
        {showSema && (
          <div className="sx-welcome-sema-wrap" data-testid="welcome-sema">
            <HomeSema
              size={132}
              lookingAtStateButton={
                effectiveState === 'first-failed' ||
                effectiveState === 'all-failed' ||
                effectiveState === 'offline'
              }
            />
          </div>
        )}
      </header>

      {/* Your first lesson */}
      <section className="sx-welcome-lead-section" aria-label="Your first lesson">
        {effectiveState === 'loading' && (
          <Island
            as="div"
            className="sx-welcome-lead-skel"
            data-testid="welcome-state-loading"
          >
            <span className="sx-sr-only">Loading a first lesson</span>
            <LoadingBlock
              className="sx-welcome-skel-cover"
              height="auto"
              label="Loading course cover"
            />
            <div className="sx-welcome-skel-body" aria-hidden="true">
              <LoadingBlock className="sx-welcome-skel-course" height={14} width="48%" />
              <LoadingBlock className="sx-welcome-skel-lesson" height={24} width="78%" />
              <LoadingBlock className="sx-welcome-skel-btn" height={44} width={112} />
            </div>
          </Island>
        )}

        {effectiveState === 'first-failed' && (
          <StateBlock
            compact
            art="failed"
            title="The first lesson didn't load."
            primaryAction={{
              label: 'Try again',
              onClick: handleRetry,
              variant: 'outline',
            }}
            role="alert"
            testId="welcome-state-first-failed"
          />
        )}

        {effectiveState === 'all-failed' && (
          <StateBlock
            compact
            art="failed"
            title="Courses didn't load. Check your connection and try again."
            primaryAction={{
              label: 'Try again',
              onClick: handleRetry,
              variant: 'outline',
            }}
            role="alert"
            testId="welcome-state-all-failed"
          />
        )}

        {effectiveState === 'offline' && (
          <StateBlock
            compact
            art="offline"
            title="You're offline. Connect once to get your first course."
            role="status"
            testId="welcome-state-offline"
          />
        )}

        {(effectiveState === 'ready' || effectiveState === 'long-names') && featured && (
          <Island as="div" interactive className="sx-welcome-lead-island">
            <button
              type="button"
              className="sx-welcome-lead"
              aria-label={leadAriaLabel}
              data-testid="welcome-lead-action"
              onClick={() => {
                logInfo('course', 'course.lesson_opened', `Started first lesson "${featured.lessonTitle}".`, {
                  courseId: featured.course.id,
                  lessonId: featured.lessonId,
                  source: 'welcome',
                })
                startWelcomeFirstLesson(featured, onNavigate)
              }}
            >
              <span className="sx-welcome-lead-cover" aria-hidden="true">
                <CourseCover
                  course={featured.course}
                  size="lead"
                  showBadgeSlot={false}
                  showProgressLine={false}
                />
              </span>
              <span className="sx-welcome-lead-info">
                <span className="sx-welcome-lead-course">{featured.course.name}</span>
                <span className="sx-welcome-lead-lesson">{featured.lessonTitle}</span>
                <span className="sx-welcome-lead-cta" aria-hidden="true">
                  {leadWord}
                </span>
              </span>
            </button>
          </Island>
        )}

        {(effectiveState === 'ready' || effectiveState === 'long-names') && !featured && (
          <StateBlock
            compact
            art="empty"
            title="No courses are installed yet."
            description="Add a course from a file or a link to start."
            primaryAction={{
              label: 'Add a course',
              onClick: () => onNavigate('/add'),
              variant: 'primary',
            }}
            role="status"
            testId="welcome-state-empty"
          />
        )}
      </section>

      {/* Or start with (shown when alternatives are available) */}
      {(effectiveState === 'ready' ||
        effectiveState === 'long-names' ||
        effectiveState === 'first-failed') &&
        alternatives.length > 0 && (
        <section className="sx-welcome-alt-section" aria-labelledby="welcome-alt-heading">
          <div className="sx-welcome-alt-head">
            <h2 id="welcome-alt-heading" className="sx-welcome-alt-title">
              Or start with
            </h2>
            <a
              href="#/add"
              className="sx-welcome-see-all sx-pressable"
              data-testid="welcome-see-all"
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onNavigate('/add')
              }}
            >
              See all
            </a>
          </div>

          <ul className="sx-welcome-alt-grid" role="list">
            {alternatives.map(course => (
              <li key={course.id} className="sx-welcome-alt-item">
                <CourseCard
                  course={course}
                  href={`#/course/${encodeURIComponent(course.id)}`}
                  showBadgeSlot={false}
                  showProgressLine={false}
                  testId="welcome-alt-card"
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    logInfo('course', 'course.opened', `Opened course "${course.name}" from Welcome.`, {
                      courseId: course.id,
                      courseName: course.name,
                      source: 'welcome',
                    })
                    onNavigate(`/course/${encodeURIComponent(course.id)}`)
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Quiet last lines */}
      <footer className="sx-welcome-foot">
        <p className="sx-welcome-foot-line">
          Have a course as a file or a link?{' '}
          <a
            href="#/add"
            className="sx-welcome-foot-link"
            data-testid="welcome-add-link"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate('/add')
            }}
          >
            Add it
          </a>
        </p>

        {!effectiveSignedIn && (
          <p className="sx-welcome-foot-line" data-testid="welcome-signin-line">
            Used Syntax before?{' '}
            <button
              type="button"
              className="sx-welcome-foot-link"
              data-testid="welcome-signin-link"
              onClick={onOpenSignIn}
            >
              Sign in
            </button>
          </p>
        )}
      </footer>

      <Slot id="welcome.end@1" model={{}} className="sx-welcome-end-slot" />
    </div>
  )
}
