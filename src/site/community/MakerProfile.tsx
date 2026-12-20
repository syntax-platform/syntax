import { useRef } from 'react'
import { shelfOf } from '@syntax-platform/course'
import { OfficialMark } from '../components/OfficialMark'
import { Section } from '../ui/page'
import { makerHue, subjectsOf, type CommunityCourse } from './community'
import { BundleCards, CourseRows, Face } from './CommunityCards'
import { useCommunity } from './communityHost'
import { CommunityMissing } from './CommunityStates'
import { useMakers } from './CommunityTabs'
import { useCarryIn } from './carry'

/**
 * Someone's profile, as a visitor sees it: who they are on the left, everything they made on the right. It is drawn
 * at once from what Community already holds, and the picture and name that were pressed move into their places.
 */
export function MakerProfile({ id }: { id: string }) {
  const { inLibrary } = useCommunity()
  const root = useRef<HTMLElement>(null)
  useCarryIn(root)
  const maker = useMakers().find(item => item.name === id)
  if (!maker) return <CommunityMissing what="Maker" />
  const subjects = subjectsOf(maker)
  const lessons = maker.courses.reduce((sum, item) => sum + item.course.totalLessons, 0)
  const isAdded = (item: CommunityCourse) => Number(inLibrary.has(item.course.id))
  return (
    <article ref={root} className="cp-profile" data-testid="community-maker-page">
      <aside className={`cp-about sx-lib-hue-${makerHue(maker.name)}`} aria-label="About">
        {/* The place for the person's compact header picture, made by the page heads; until then their colour. */}
        <span className="cp-about-head" aria-hidden="true" />
        <Face name={maker.name} size={96} />
        <div className="cp-about-words">
          <h1>
            <span className="cp-about-name" data-carry="name">
              <span>{maker.name}</span>
              {maker.official && <OfficialMark size={20} />}
            </span>
          </h1>
          <p>{maker.official ? 'The courses that come with Syntax, made by the people who build it.' : 'Shares courses on Community.'}</p>
        </div>
        <dl className="cp-figures">
          <div><dt>{maker.courses.length === 1 ? 'Course' : 'Courses'}</dt><dd>{maker.courses.length}</dd></div>
          <div><dt>Lessons</dt><dd>{lessons}</dd></div>
          <div><dt>{subjects.length === 1 ? 'Subject' : 'Subjects'}</dt><dd>{subjects.length}</dd></div>
        </dl>
      </aside>
      <div className="cp-page cp-made">
        {subjects.map(subject => (
          <Section key={subject} title={subject}>
            <CourseRows about byline={false} courses={maker.courses.filter(item => shelfOf(item.course.subject) === subject).sort((a, b) => isAdded(a) - isAdded(b))} />
          </Section>
        ))}
        {maker.bundles.length > 0 && <Section title="Bundles"><BundleCards bundles={maker.bundles} byline={false} /></Section>}
      </div>
    </article>
  )
}
