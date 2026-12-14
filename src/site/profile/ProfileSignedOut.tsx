import { useEffect, useMemo, useState } from 'react'
import { Download, Settings2 } from 'lucide-react'
import { startDemo, useAccountState } from '../account/accountState'
import {
  finishedLessonCount,
  useSiteCourses,
} from '../courses'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logWarn } from '../core/log'
import { downloadSyntaxBackup } from '../search/searchData'
import { RestoreBackupButton } from './RestoreBackupButton'
import { Sema } from '../sema/Sema'
import { DEFAULT_SITE_PREFS, type SitePrefs } from '../settings/settingsModel'
import { CourseCard } from '../ui/card'
import { Island } from '../ui/island'
import { Key } from '../ui/key/Key'
import { Lane } from '../ui/lane'
import { resolveCategory } from '../ui/planet'
import { StateBlock } from '../ui/state'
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
}

export function ProfileSignedOut({
  prefs = DEFAULT_SITE_PREFS,
  onNavigate,
  onNotice,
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

  // Signed-out Profile carries no Sign In or Sign Up block (required sign-in happens on WelcomeGate,
  // DECISIONS N87). Only copies of Syntax with no account service reach this page, so the top says
  // where progress lives and Dev offers the demo on a raised 3D button.
  const localHeader = (
    <div className="sx-so-header" data-testid="profile-local-only">
      <h1 className="sx-so-title">Profile</h1>
      <p className="sx-so-line">Your progress is saved on this device.</p>
      {accountState.demoAvailable && (
        <Key
          tone="ink"
          width="words"
          size="small"
          data-testid="profile-try-demo"
          onClick={() => {
            const result = startDemo('profile')
            onNotice?.(
              result.ok
                ? "You're in the demo account. Nothing you do here is kept."
                : 'The demo did not start. Nothing was changed.',
            )
          }}
        >
          Try the Demo Account
        </Key>
      )}
    </div>
  )

  return (
    <section
      className="sx-profile-page sx-profile-signed-out"
      aria-label="Profile"
      data-testid="page-profile"
      data-account="signed-out"
    >
      <ProfileHero
        avatar={avatar}
        avatarSize={avatarSize}
        categories={studied.length > 0 ? studied : PLACEHOLDER_PLANETS}
        isPhone={isPhone}
        viewportHeight={viewportHeight}
        heightReserve={isPhone ? 280 : 260}
        grey={true}
        above={localHeader}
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
            <Key
              size="small"
              width="words"
              tone="quiet"
              data-testid="profile-download-backup"
              onClick={() => {
                if (downloadSyntaxBackup()) {
                  onNotice?.('Backup downloaded')
                } else {
                  const message = 'Could not make a backup. Check your browser settings and try again.'
                  logWarn('course', 'course.backup_failed', message)
                  onNotice?.(message)
                }
              }}
            >
              <Download strokeWidth={2} aria-hidden="true" />
              Download a Backup
            </Key>
          )}
          <Key
            size="small"
            width="words"
            tone="quiet"
            data-testid="profile-open-settings"
            onClick={() => onNavigate('/settings')}
          >
            <Settings2 strokeWidth={2} aria-hidden="true" />
            Settings
          </Key>
        </div>
      </Island>
    </section>
  )
}
