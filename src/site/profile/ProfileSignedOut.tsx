import { useEffect, useMemo, useState } from 'react'
import { Download, Settings2, UserPlus } from 'lucide-react'
import { SignInButton } from '../account/SignInButton'
import { openSignInWindow } from '../account/signInWindowStore'
import { signInProblem, useAccountState } from '../account/accountState'
import {
  finishedLessonCount,
  useSiteCourses,
} from '../courses'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo } from '../core/log'
import { downloadSyntaxBackup } from '../search/searchData'
import { RestoreBackupButton } from './RestoreBackupButton'
import { Sema } from '../sema/Sema'
import { DEFAULT_SITE_PREFS, type SitePrefs } from '../settings/settingsModel'
import { Button } from '../ui/action'
import { CourseCard } from '../ui/card'
import { Island } from '../ui/island'
import { Lane } from '../ui/lane'
import { resolveCategory } from '../ui/planet'
import { StateBlock } from '../ui/state'
import { ProfileClasses } from './ProfileClasses'
import { ProfileTabs, type ProfileTab } from './ProfileTabs'
import { AVATAR_PX, ProfileHero } from './ProfileHero'
import { type StudiedCategoryPlanet } from './ProfileOrbit'
import './profileSignedOut.css'

/**
 * Profile, signed out (owner, 2026-12-08 ~21:40 and 2026-12-09 ~00:30): a
 * different page, not the signed-in Profile with parts missing. Clean and
 * calm.
 *   - Sign in at the top middle, large: the only place Sign in lives, with
 *     one short line on what an account gives.
 *   - The same clean, huge orbit as signed in, no cutouts, planets in grey:
 *     nothing fills it yet. It keeps turning (N45) and gets smaller as the
 *     page scrolls.
 *   - What is saved on this device, below the orbit.
 * No Learning activity, no Your progress, no days in a row.
 */

/** Grey stand-ins when nothing is studied yet, so the orbit is never bare. */
const PLACEHOLDER_PLANETS: StudiedCategoryPlanet[] = [
  { categoryId: 'math', name: 'Math', lessons: 4 },
  { categoryId: 'computing', name: 'Computing', lessons: 2 },
  { categoryId: 'science', name: 'Science', lessons: 1 },
]

const SIGNED_OUT_TABS: readonly ProfileTab[] = ['overview', 'classes']

const PHONE_QUERY = '(max-width: 767px)'

function usePhone(): boolean {
  const [phone, setPhone] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(PHONE_QUERY).matches
      : false,
  )
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(PHONE_QUERY)
    const update = () => setPhone(mq.matches)
    update()
    mq.addEventListener?.('change', update)
    return () => mq.removeEventListener?.('change', update)
  }, [])
  return phone
}

export interface ProfileSignedOutProps {
  prefs?: SitePrefs
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  onRequestSignIn?: () => void
}

export function ProfileSignedOut({
  prefs = DEFAULT_SITE_PREFS,
  onNavigate,
  onNotice,
  onRequestSignIn,
}: ProfileSignedOutProps) {
  const accountState = useAccountState()
  const { courses } = useSiteCourses()
  const isPhone = usePhone()
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window === 'undefined' ? 0 : window.innerHeight,
  )
  useEffect(() => {
    if (typeof window === 'undefined') return
    const update = () => setViewportHeight(window.innerHeight)
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  const studied = useMemo<StudiedCategoryPlanet[]>(() => {
    const byCat = new Map<string, StudiedCategoryPlanet>()
    for (const course of courses) {
      if (course.enabled === false) continue
      const done = finishedLessonCount(course)
      if (done <= 0) continue
      const cat = resolveCategory(course.subject?.trim() || 'General')
      const prev = byCat.get(cat.id)
      if (prev) prev.lessons += done
      else byCat.set(cat.id, { categoryId: cat.id, name: cat.name, lessons: done })
    }
    return Array.from(byCat.values())
  }, [courses])

  const lessonsDone = useMemo(
    () => courses.reduce((sum, course) => sum + (course.enabled === false ? 0 : finishedLessonCount(course)), 0),
    [courses],
  )

  // The avatar matches the signed-in hero, so the page keeps its shape after
  // signing in.
  const avatarSize = isPhone ? AVATAR_PX.phone : AVATAR_PX.desk

  const problem = signInProblem(accountState.signIn)
  const busy = accountState.signIn === 'loading'

  const installed = courses.slice(0, 6)

  const avatar = (
    <div className="sx-profile-avatar-shell" data-testid="profile-avatar-shell">
      <div className="sx-profile-avatar-sema" data-testid="profile-sema-avatar">
        <Sema
          variant="face"
          state="idle"
          shape={prefs.semaShape}
          tail={prefs.semaTail}
          expression={prefs.semaExpression}
          size={avatarSize - 8}
          interactive={true}
          followCursor={true}
          ariaLabel="Your Sema companion"
        />
      </div>
    </div>
  )

  const signInBlock =
    accountState.signIn === 'not-configured' && !accountState.demoAvailable ? (
      // No account service in this copy and no demo to offer: nothing to
      // press, so the top says plainly where progress lives.
      <div className="sx-so-sign-in" data-testid="profile-local-only">
        <h1 className="sx-so-title">Profile</h1>
        <p className="sx-so-line">Your progress is saved on this device.</p>
      </div>
    ) : (
      <div className="sx-so-sign-in" data-testid="profile-sign-in-block">
        <div className="sx-so-actions">
          <button
            type="button"
            className="sx-profile-signup-btn is-hero"
            data-testid="profile-sign-up"
            disabled={busy}
            onClick={() => {
              logInfo('auth', 'auth.sign_up_pressed', 'Sign up pressed on Profile.', {
                signIn: accountState.signIn,
              })
              openSignInWindow('sign-up', 'profile')
            }}
          >
            <UserPlus size={20} strokeWidth={2.2} aria-hidden="true" />
            <span>Sign Up</span>
          </button>
          <SignInButton
            size="hero"
            busy={busy}
            testId="profile-sign-in"
            onPress={() => {
              logInfo('auth', 'auth.sign_in_pressed', 'Sign in pressed on Profile.', {
                signIn: accountState.signIn,
              })
              onRequestSignIn?.()
            }}
          />
        </div>
        <p className="sx-so-line" data-testid="profile-sign-in-line">
          {problem ? problem.title : 'Keep your progress on every device.'}
        </p>
      </div>
    )

  return (
    <section
      className="sx-profile-page sx-profile-signed-out"
      aria-label="Profile"
      data-testid="page-profile"
      data-account="signed-out"
    >
      <ProfileTabs tabs={SIGNED_OUT_TABS}>
        {tab => tab === 'classes' ? <ProfileClasses onNotice={onNotice} startEmpty /> : (
      <div className="sx-pt-stack">
      <ProfileHero
        avatar={avatar}
        avatarSize={avatarSize}
        categories={studied.length > 0 ? studied : PLACEHOLDER_PLANETS}
        isPhone={isPhone}
        viewportHeight={viewportHeight}
        heightReserve={isPhone ? 280 : 260}
        grey={true}
        above={signInBlock}
      />

      <Island
        as="section"
        className="sx-so-device"
        aria-labelledby="profile-device-heading"
        data-testid="profile-device-section"
      >
        <div className="sx-so-device-head">
          <h2 id="profile-device-heading" className="sx-so-device-title">
            On This Device
          </h2>
          <p className="sx-so-device-sub" data-testid="profile-device-summary">
            {courses.length === 0
              ? 'Nothing saved yet. Courses you add are kept in this browser.'
              : `${courses.length} ${courses.length === 1 ? 'course' : 'courses'}, ${lessonsDone} ${
                  lessonsDone === 1 ? 'lesson' : 'lessons'
                } finished. Kept in this browser.`}
          </p>
        </div>

        {installed.length > 0 ? (
          <Lane ariaLabel="Courses on this device" size="compact" testId="profile-device-lane">
            {installed.map(course => (
              <div key={course.id} className="sx-profile-lane-item">
                <CourseCard
                  course={siteCourseToLibraryCourse(course)}
                  href={`#/course/${encodeURIComponent(course.id)}`}
                  meta={`${finishedLessonCount(course)} of ${course.lessons.length} ${
                    course.lessons.length === 1 ? 'lesson' : 'lessons'
                  }`}
                  showBadgeSlot={false}
                  showProgressLine={false}
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    onNavigate(`/course/${encodeURIComponent(course.id)}`)
                  }}
                />
              </div>
            ))}
          </Lane>
        ) : (
          <StateBlock
            compact={true}
            art="empty"
            title="No Courses Yet"
            primaryAction={{ label: 'Find a Course', variant: 'outline', onClick: () => onNavigate('/add') }}
            testId="profile-device-empty"
          />
        )}

        <div className="sx-so-device-actions">
          <RestoreBackupButton onNotice={onNotice} />
          {courses.length > 0 && (
            <Button
              variant="outline"
              size="compact"
              data-testid="profile-download-backup"
              onClick={() => {
                if (downloadSyntaxBackup()) onNotice?.('Backup downloaded')
              }}
            >
              <Download size={15} strokeWidth={2} aria-hidden="true" />
              <span>Download a Backup</span>
            </Button>
          )}
          <Button
            variant="quiet"
            size="compact"
            data-testid="profile-open-settings"
            onClick={() => onNavigate('/settings')}
          >
            <Settings2 size={15} strokeWidth={2} aria-hidden="true" />
            <span>Settings</span>
          </Button>
        </div>
      </Island>
      </div>
        )}
      </ProfileTabs>
    </section>
  )
}
