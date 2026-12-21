import { useRef, useState } from 'react'
import { shelfOf } from '@syntax-platform/course'
import { BookOpen, FileText, Layers } from 'lucide-react'
import { OfficialMark } from '../components/OfficialMark'
import { Section } from '../ui/page'
import { countOf, subjectsOf, type CommunityCourse } from './community'
import { BundleCards, CourseRows, Face, SideCard } from './CommunityCards'
import { useCommunity } from './communityHost'
import { CommunityMissing } from './CommunityStates'
import { useMakers } from './CommunityTabs'
import { useCarryIn } from './carry'

/**
 * A maker's public Community page (Modrinth-style header + courses main column + quiet sidebar).
 * Separate from the signed-in owner's Profile page, which stays untouched.
 */
export function MakerProfile({ id }: { id: string }) {
  const { inLibrary } = useCommunity()
  const root = useRef<HTMLElement>(null)
  const [subjectFilter, setSubjectFilter] = useState<string | null>(null)
  useCarryIn(root)

  const maker = useMakers().find(item => item.name === id)
  if (!maker) return <CommunityMissing what="Maker" />

  const subjects = subjectsOf(maker)
  const lessons = maker.courses.reduce((sum, item) => sum + item.course.totalLessons, 0)
  const pages = maker.courses.reduce(
    (sum, item) => sum + item.site.lessons.reduce((inner, step) => inner + (step.pages?.length ?? 0), 0),
    0,
  )
  const isAdded = (item: CommunityCourse) => Number(inLibrary.has(item.course.id))
  const visibleCourses = (subjectFilter
    ? maker.courses.filter(item => shelfOf(item.course.subject) === subjectFilter)
    : maker.courses
  ).slice().sort((a, b) => isAdded(a) - isAdded(b))

  return (
    <article ref={root} className="cp-mprofile" data-testid="community-maker-page">
      <header className="cp-mprofile-head">
        <Face name={maker.name} size={84} />
        <div className="cp-mprofile-words">
          <h1 className="cp-mprofile-name" data-carry="name">
            <span>{maker.name}</span>
            {maker.official && <OfficialMark size={20} />}
          </h1>
          <p className="cp-mprofile-bio">
            {maker.official
              ? 'Official interactive courses crafted by the team behind Syntax.'
              : 'Creates and shares interactive courses on Syntax Community.'}
          </p>
          <div className="cp-mprofile-stats">
            <span className="cp-stat">
              <Layers size={14} strokeWidth={2} aria-hidden="true" />
              <strong>{maker.courses.length}</strong>
              <span>{maker.courses.length === 1 ? 'course' : 'courses'}</span>
            </span>
            <span className="cp-stat">
              <BookOpen size={14} strokeWidth={2} aria-hidden="true" />
              <strong>{lessons}</strong>
              <span>lessons</span>
            </span>
            {pages > 0 && (
              <span className="cp-stat">
                <FileText size={14} strokeWidth={2} aria-hidden="true" />
                <strong>{pages}</strong>
                <span>pages</span>
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="cp-mprofile-body">
        <div className="cp-mprofile-main">
          {subjects.length > 1 && (
            <div className="cp-chips" role="group" aria-label="Filter by Subject">
              <button
                type="button"
                className="sx-community-chip"
                aria-pressed={subjectFilter === null}
                onClick={() => setSubjectFilter(null)}
              >
                All Subjects
                <span className="sx-community-chip-count">{maker.courses.length}</span>
              </button>
              {subjects.map(sub => (
                <button
                  key={sub}
                  type="button"
                  className="sx-community-chip"
                  aria-pressed={subjectFilter === sub}
                  onClick={() => setSubjectFilter(cur => (cur === sub ? null : sub))}
                >
                  {sub}
                </button>
              ))}
            </div>
          )}

          <Section title={subjectFilter ? `${subjectFilter} Courses` : 'Published Courses'}>
            <CourseRows about byline={false} courses={visibleCourses} />
          </Section>

          {maker.bundles.length > 0 && (
            <Section title="Bundles">
              <BundleCards bundles={maker.bundles} byline={false} />
            </Section>
          )}
        </div>

        <aside className="cp-mprofile-side" aria-label="Maker Details">
          <SideCard title="Overview">
            <dl className="sx-community-details">
              <div><dt>Courses</dt><dd>{maker.courses.length}</dd></div>
              <div><dt>Lessons</dt><dd>{lessons}</dd></div>
              {pages > 0 && <div><dt>Pages</dt><dd>{pages}</dd></div>}
              <div><dt>Subjects</dt><dd>{countOf(subjects.length, 'Subject')}</dd></div>
            </dl>
          </SideCard>
          <SideCard title="Subjects">
            <ul className="sx-community-tags">
              {subjects.map(sub => <li key={sub}>{sub}</li>)}
            </ul>
          </SideCard>
        </aside>
      </div>
    </article>
  )
}
