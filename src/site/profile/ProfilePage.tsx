import { useEffect, useMemo, useState } from 'react'
import { PenLine, UserRound } from 'lucide-react'
import { useLocation } from 'wouter'
import { useAccoladeCount } from '../accolades/AccoladesButton'
import { AccoladesSheet } from '../accolades/AccoladesSheet'
import { AccoladeGlyph } from '../accolades/Glyphs'
import { useAccount } from '../account'
import { AdminTab } from '../admin/AdminTab'
import { useAsksPower, useRunsSyntax } from '../admin/adminPower'
import { useAuthActions } from '../core/auth/clerkAuth'
import { finishedLessonCount, useSiteCourses, type SiteCourse } from '../courses'
import { useLearned } from '../courses/learned'
import { profileTabOf } from '../frame/routeState'
import { useBehind } from '../shell/behind'
import { Key } from '../ui/key/Key'
import { resolveCategory } from '../ui/planet'
import { usePhone } from '../ui/useMedia'
import { AccountStatus } from './AccountStatus'
import { AccountWindow } from './AccountWindow'
import { ActivityProvider } from './activity/Activity'
import { EditProfile } from './EditProfile'
import { InitialPicture } from './InitialPicture'
import { Overview } from './Overview'
import { useProfileCard } from './profileCard'
import { ProfileHead } from './ProfileHead'
import type { StudiedCategoryPlanet } from './ProfileOrbit'
import { shownPicture } from './profilePicture'
import { ProfileBar, ProfilePanel, useProfileTab } from './ProfileTabs'
import { Statistics } from './Statistics'
import { SubjectLight } from './subjectLight'
import './profile.css'

const categoryOf = (course: SiteCourse) => resolveCategory(course.subject?.trim() || 'General')

/** The orbit's planets: one for each subject with a finished lesson. */
function studiedCategories(courses: readonly SiteCourse[]): StudiedCategoryPlanet[] {
  const studied = new Map<string, StudiedCategoryPlanet>()
  for (const course of courses) {
    const done = course.enabled ? finishedLessonCount(course) : 0
    if (done === 0) continue
    const { id, name } = categoryOf(course)
    studied.set(id, { categoryId: id, name, lessons: done + (studied.get(id)?.lessons ?? 0) })
  }
  return [...studied.values()]
}

/** The answer draws things again, so it is asked for once the page is looked at, and not while it is made ready out of sight. */
function AsksPower({ account }: { account: string | null }) {
  useAsksPower(account, !useBehind())
  return null
}

export interface ProfilePageProps {
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
}

/** Your profile: the head, then a row of tabs. Only for a person with an account, as all of Syntax is. */
export function ProfilePage({ onNavigate, onNotice }: ProfilePageProps) {
  const isPhone = usePhone()
  const account = useAccount()
  const auth = useAuthActions()
  const card = useProfileCard()
  const picture = shownPicture(account, card.picture)
  const accolades = useAccoladeCount()
  const { courses } = useSiteCourses()
  const { todayKey, records, stats } = useLearned()
  const [editing, setEditing] = useState(false)
  const [accoladesOpen, setAccoladesOpen] = useState(false)
  const accountOpen = profileTabOf(useLocation()[0]) === 'account'
  const runsSyntax = useRunsSyntax(account?.uid ?? null, false)
  const { tab, from, pick } = useProfileTab(onNavigate, runsSyntax)

  // Edit Profile's choices show on the head of the page, so the whole head is brought into view above or beside it.
  const hasBio = card.bio !== ''
  useEffect(() => {
    if (editing) document.querySelector('.sx-profile-head')?.scrollIntoView?.({ block: 'end' })
  }, [editing, hasBio])

  const categories = useMemo(() => studiedCategories(courses), [courses])
  // Which planet a course belongs to, for the ring when it counts by course.
  const categoryOfCourse = useMemo(() => new Map(courses.map(course => [course.id, categoryOf(course).id])), [courses])
  const charted = useMemo(() => courses.map(({ id, name, cover }) => ({ id, name, hue: cover.hue })), [courses])

  // An account without a name shows its progress as the title ("4 of 16 lessons"; never "Guest learner").
  const { lessonsFinished, totalLessons } = stats
  const name = account?.displayName ?? (totalLessons > 0 ? `${lessonsFinished} of ${totalLessons} ${totalLessons === 1 ? 'lesson' : 'lessons'}` : 'Profile')

  return (
    <section className="sx-profile-page" aria-label="Profile" data-testid="page-profile">
      <SubjectLight donut={stats.donut} categories={categories} categoryOfCourse={categoryOfCourse}>
        <ProfileHead
          picture={
            <div className="sx-profile-avatar-shell">
              {picture.kind === 'photo' ? (
                <img src={picture.url} alt={name} className="sx-profile-avatar-img" data-testid="profile-avatar-image" />
              ) : (
                <InitialPicture name={name} testId="profile-initial-avatar" />
              )}
            </div>
          }
          banner={card.banner}
          categories={categories}
          isPhone={isPhone}
        >
          <div className="sx-profile-words">
            <div className="sx-profile-name-row" data-testid="profile-identity">
              <h1 className="sx-profile-id-name" data-testid="profile-display-name">
                {name}
              </h1>
              <AccountStatus testId="profile-status" />
            </div>
            <ul className="sx-profile-badges">
              <li>
                <button
                  type="button"
                  className="sx-profile-badge"
                  data-testid="profile-open-accolades"
                  data-has-new={accolades.hasNew || undefined}
                  aria-label={accolades.hasNew ? 'Accolades, new card earned' : 'Accolades'}
                  onClick={() => setAccoladesOpen(true)}
                >
                  <AccoladeGlyph size={16} />
                  {accolades.earned === 0 ? 'Accolades' : `${accolades.earned} ${accolades.earned === 1 ? 'Accolade' : 'Accolades'}`}
                </button>
              </li>
              {categories.slice(0, isPhone ? 2 : 4).map(category => (
                <li key={category.categoryId} className={`sx-profile-badge sx-lib-hue-${resolveCategory(category.categoryId).hue}`} data-subject>
                  {category.name}
                </li>
              ))}
            </ul>
          </div>
          {card.bio ? (
            <p className="sx-profile-bio" data-testid="profile-bio">{card.bio}</p>
          ) : categories.length === 0 && (
            <p className="sx-profile-bio" data-quiet>Finish a lesson, and its subject joins your orbit as a planet.</p>
          )}
        </ProfileHead>
        <AsksPower account={account?.uid ?? null} />
        <ProfileBar
          tab={tab}
          admin={runsSyntax}
          onPick={pick}
          keys={
            <>
              <Key size="small" width="words" tone="quiet" aria-label="Edit Profile" data-testid="profile-edit" onClick={() => setEditing(true)}>
                <PenLine size={16} strokeWidth={2.2} aria-hidden="true" />
                <span className="sx-pt-key-word">Edit Profile</span>
              </Key>
              <Key size="small" width="words" tone="quiet" aria-label="Account" data-testid="profile-open-account" onClick={() => onNavigate('/profile/account')}>
                <UserRound size={16} strokeWidth={2.2} aria-hidden="true" />
                <span className="sx-pt-key-word">Account</span>
              </Key>
            </>
          }
        />
        <ActivityProvider courses={charted} todayKey={todayKey} records={records}>
          <ProfilePanel tab={tab} from={from}>
            {tab === 'admin' ? (
              <AdminTab onNavigate={onNavigate} />
            ) : tab === 'statistics' ? (
              <Statistics onNavigate={onNavigate} onNotice={onNotice} />
            ) : (
              <Overview subjects={categories.length} userId={account?.uid ?? 'me'} name={name} onNavigate={onNavigate} />
            )}
          </ProfilePanel>
        </ActivityProvider>
      </SubjectLight>

      <AccountWindow open={accountOpen} name={name} onNavigate={onNavigate} onNotice={onNotice} />
      <EditProfile
        open={editing}
        onClose={() => setEditing(false)}
        name={name}
        photoUrl={account?.avatarUrl ?? null}
        onNotice={onNotice}
        onEditAccount={account && auth.isClerkActive ? () => {
          setEditing(false)
          auth.openAccount()
        } : undefined}
      />
      <AccoladesSheet open={accoladesOpen} onClose={() => setAccoladesOpen(false)} onNavigate={onNavigate} />
    </section>
  )
}
