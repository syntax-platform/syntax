import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Download, Settings2 } from 'lucide-react'
import { SignInButton } from '../account/SignInButton'
import { signInProblem, useAccountState } from '../account/accountState'
import {
  finishedLessonCount,
  useSiteCourses,
} from '../courses'
import { usePageVisible } from '../frame/pageVisibility'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo } from '../log'
import { downloadSyntaxBackup } from '../search/searchData'
import { Sema } from '../sema/Sema'
import { DEFAULT_SITE_PREFS, type SitePrefs } from '../settings/settingsModel'
import { Button } from '../ui/action'
import { CourseCard } from '../ui/card'
import { NotchedIsland } from '../ui/island'
import { Lane } from '../ui/lane'
import { resolveCategory } from '../ui/planet'
import { PLANET_PX, ProfileOrbitStage, type StudiedCategoryPlanet } from './ProfileOrbit'
import { orbitLayout, ringRatioForAvatar } from './orbitGeometry'
import { maxNotchRadiusForWidth } from '../ui/island/notchPath'
import './profileSignedOut.css'

/**
 * Profile, signed out (owner, 2026-12-08 ~21:40, items 4 and 5): a different
 * page, not the signed-in Profile with parts missing.
 *   - Sign in at the top middle, large: the page's main action, with one
 *     short line on what an account gives.
 *   - A smaller orbit with more room around it, planets in grey: nothing
 *     fills it yet. It keeps turning (N45: never stop visible motion).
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
  const pageVisible = usePageVisible()
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [inView, setInView] = useState(true)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const measure = () => {
      const w = Math.round(el.getBoundingClientRect().width)
      setWidth(prev => (prev === w ? prev : w))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = stageRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      entries => {
        const entry = entries[0]
        if (entry) setInView(entry.isIntersecting)
      },
      { rootMargin: '240px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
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

  // A small, calm orbit (owner, 2026-12-08: "the orbit hero smaller ... a
  // smaller cutout circle with more gap"). Everything here is well under the
  // signed-in hero: the avatar, the planets (always the small planet range),
  // the rings and so the round hole, which leaves wide shoulders of tab on
  // both sides of it.
  const avatarSize = isPhone ? 56 : 64
  const planetMax = PLANET_PX.phone.max
  const clearance = isPhone ? 14 : 16
  const seamHalf = isPhone ? 8 : 12
  const maxRings = isPhone ? 150 : 176
  const gapForMax = orbitLayout({ ringsSize: maxRings, planetMax, clearance }).gap
  // The hole has to fit the tab (or the tab drops its cutout), and keep at
  // least a third of the tab's width as shoulders on a narrow phone.
  const fitRings =
    width > 0
      ? Math.floor(
          Math.min(2 * (maxNotchRadiusForWidth(width, seamHalf) - gapForMax), width * 0.66 - 2 * gapForMax),
        )
      : maxRings
  const ringsSize = Math.max(120, Math.min(maxRings, fitRings))
  const orbit = useMemo(
    () => orbitLayout({ ringsSize, planetMax, clearance }),
    [ringsSize, planetMax, clearance],
  )
  const ringRatio = useMemo(
    () => ringRatioForAvatar(ringsSize, avatarSize, isPhone ? 8 : 10),
    [ringsSize, avatarSize, isPhone],
  )
  const holeDepth = orbit.notchRadius - seamHalf
  const style = {
    '--sx-so-seam': `${seamHalf * 2}px`,
    '--sx-so-hole-room': `${holeDepth + (isPhone ? 18 : 24)}px`,
  } as CSSProperties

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

  return (
    <section
      className="sx-profile-page sx-profile-signed-out"
      aria-label="Profile"
      data-testid="page-profile"
      data-account="signed-out"
      style={style}
    >
      <NotchedIsland
        as="header"
        className="sx-so-hero"
        notchEdge="bottom"
        notchAlign="center"
        notchSize={ringsSize}
        notchGap={orbit.gap}
        notchOffsetY={seamHalf}
        data-testid="profile-hero"
      >
        {accountState.signIn === 'not-configured' && !accountState.demoAvailable ? (
          // No account service in this copy and no demo to offer: nothing to
          // press, so the top says plainly where progress lives.
          <div className="sx-so-sign-in" data-testid="profile-local-only">
            <h1 className="sx-so-title">Profile</h1>
            <p className="sx-so-line">Your progress is saved on this device.</p>
          </div>
        ) : (
          <div className="sx-so-sign-in" data-testid="profile-sign-in-block">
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
            <p className="sx-so-line" data-testid="profile-sign-in-line">
              {problem ? problem.title : 'Keep your progress on every device.'}
            </p>
          </div>
        )}
      </NotchedIsland>

      <div ref={stageRef} className="sx-so-seam" data-testid="profile-orbit-seam">
        <div className="sx-so-orbit-wrap" data-grey="true">
          <ProfileOrbitStage
            ringsSize={ringsSize}
            stageSize={orbit.stageSize}
            avatarSize={avatarSize}
            ringRatio={ringRatio}
            avatar={avatar}
            categories={studied.length > 0 ? studied : PLACEHOLDER_PLANETS}
            isPhone={true}
            highlightedCategoryIds={null}
            pinnedCategoryId={null}
            activeTooltipCategoryId={null}
            paused={!inView || !pageVisible}
            onPlanetHover={() => {}}
            onPlanetFocus={() => {}}
            onPlanetToggle={() => {}}
          />
        </div>
      </div>

      <NotchedIsland
        as="section"
        className="sx-so-device"
        notchAlign="center"
        notchSize={ringsSize}
        notchGap={orbit.gap}
        notchOffsetY={seamHalf}
        aria-labelledby="profile-device-heading"
        data-testid="profile-device-section"
      >
        <div className="sx-so-device-head">
          <h2 id="profile-device-heading" className="sx-so-device-title">
            On this device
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
        ) : null}

        {/* Nothing saved: the line above says so, so no empty-state art here,
            just the way to start (keeps the signed-out page small). */}
        <div className="sx-so-device-actions">
          {courses.length === 0 && (
            <Button
              variant="outline"
              size="compact"
              data-testid="profile-device-empty"
              onClick={() => onNavigate('/add')}
            >
              <span>Find a course</span>
            </Button>
          )}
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
              <span>Download backup</span>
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
      </NotchedIsland>
    </section>
  )
}
