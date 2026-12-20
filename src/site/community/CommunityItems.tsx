import { shelfOf } from '@syntax-platform/course'
import { Check } from 'lucide-react'
import { getNextLessonForCourse, isOfficial } from '../courses'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { getCourseState } from '../library/libraryModel'
import { LessonPicture } from '../pixelCards/LessonTile'
import { Key } from '../ui/key'
import { pressLink, Row, RowList, Section } from '../ui/page'
import { COMMUNITY_BUNDLES, missingFrom } from './bundles'
import { ARRIVED_ON, bundleMaker, countOf, dayOf, readMakers, type CommunityCourse } from './community'
import { OfficialMark } from '../components/OfficialMark'
import { Added, BundleFan, BundleGrid, CourseTiles, CourseRows, makerFacts, MakerPicture, SideCard } from './CommunityLists'
import { useCommunity } from './communityHost'
import { CommunityMissing } from './CommunityStates'
import { ItemPage } from './ItemPage'
import { BundleCards, BundlePics, CourseRows as TabRows } from './trial/Place'
import { trialLook } from './trial/trial'

// TRIAL ONLY: the course and bundle pages wear the same cards as the lists.
const tabs = trialLook() === 'tabs'

const OPEN_WORDS = { 'not-started': 'Start', 'in-progress': 'Continue', finished: 'Open Again' } as const

/** What a learner does on each kind of page, in their own words. Reading is in every lesson, so it is not listed. */
const DOES: Record<string, string> = {
  'choose-one': 'Choose an Answer',
  'choose-many': 'Choose Several',
  keypad: 'Work It Out',
  'match-pairs': 'Match Pairs',
  'put-in-order': 'Put in Order',
  'build-from-tiles': 'Build From Tiles',
  plot: 'Move a Graph',
}

export function CommunityCoursePage({ id }: { id: string }) {
  const { courses, mine, paths, go, addCourse, start } = useCommunity()
  const item = courses.find(other => other.course.id === id)
  if (!item) return <CommunityMissing what="Course" />

  const { site } = item
  const added = mine.get(id)
  const course = added ? siteCourseToLibraryCourse(added) : item.course
  const finished = new Set(added?.progress.completedLessonIds)
  const pages = site.lessons.reduce((sum, step) => sum + (step.pages?.length ?? 0), 0)
  const does = [...new Set(site.lessons.flatMap(step => step.pages?.map(page => page.kind) ?? []))].flatMap(kind => DOES[kind] ?? [])
  const bundles = COMMUNITY_BUNDLES.filter(bundle => bundle.courseIds.includes(id))
  const arrived = ARRIVED_ON.get(id)
  const more = alike(item, courses)
  const maker = site.author ? { name: site.author, path: paths.maker(site.author) } : undefined

  return (
    <ItemPage
      testId="community-course-page"
      trail={{ label: 'Courses', path: paths.place('courses') }}
      picture={<LessonPicture lesson={item.course} size="large" />}
      name={site.name}
      badge={isOfficial(site) && <OfficialMark />}
      maker={maker}
      about={site.quietLine}
      facts={[site.subject, countOf(site.lessons.length, 'Lesson')].filter((fact): fact is string => Boolean(fact))}
      action={
        added && start ? (
          <Key size="small" width="words" data-testid="community-start" onClick={() => start(added, getNextLessonForCourse(added).lessonId)}>
            {OPEN_WORDS[getCourseState(course)]}
          </Key>
        ) : (
          <Key size="small" width="words" data-testid="community-add" onClick={() => addCourse.run(site)}>
            {addCourse.label}
          </Key>
        )
      }
      side={
        <>
          {does.length > 0 && (
            <SideCard title="What You Do">
              <ul className="sx-community-tags">{does.map(word => <li key={word}>{word}</li>)}</ul>
            </SideCard>
          )}
          <SideCard title="Details">
            <Facts
              rows={[
                ['Subject', site.subject],
                ['Lessons', String(site.lessons.length)],
                ['Pages', pages > 0 ? String(pages) : null],
                ['Made By', site.author || null],
                ['New On', arrived ? dayOf(arrived) : null],
                ['In Your Library', start ? (added ? 'Yes' : 'Not Yet') : null],
              ]}
            />
          </SideCard>
          {bundles.length > 0 && (
            <SideCard title={bundles.length === 1 ? 'In This Bundle' : 'In These Bundles'}>
              <ul className="sx-community-side-links">
                {bundles.map(bundle => {
                  const path = paths.bundle(bundle.id)
                  return (
                    <li key={bundle.id}>
                      <a href={`#${path}`} onClick={event => pressLink(event, () => go(path))}>
                        <span>{bundle.name}</span>
                        <small>{countOf(bundle.courseIds.length, 'Course')} by {bundleMaker(bundle)}</small>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </SideCard>
          )}
        </>
      }
    >
      <Section title="Lessons" testId="community-inside">
        <RowList className="sx-community-steps">
          {site.lessons.map((step, index) => (
            <Row
              key={step.id}
              icon={<span className="sx-community-step-number" data-done={finished.has(step.id) || undefined}>{finished.has(step.id) ? <Check size={15} strokeWidth={3} role="img" aria-label="Finished" /> : index + 1}</span>}
              title={step.name}
              meta={step.pages?.length ? countOf(step.pages.length, 'Page') : undefined}
              onPress={added && start ? () => start(added, step.id) : undefined}
            />
          ))}
        </RowList>
      </Section>
      {more.length > 0 && (
        <Section title="More Like This" testId="community-more">
          {tabs ? <TabRows courses={more} /> : <CourseTiles courses={more} />}
        </Section>
      )}
    </ItemPage>
  )
}

/** Up to three more on the same subject. */
function alike(item: CommunityCourse, courses: readonly CommunityCourse[]): CommunityCourse[] {
  return courses.filter(other => other !== item && shelfOf(other.course.subject) === shelfOf(item.course.subject)).slice(0, 3)
}

export function CommunityBundlePage({ id }: { id: string }) {
  const { courses, inLibrary, paths, addBundle, seeBundle } = useCommunity()
  const bundle = COMMUNITY_BUNDLES.find(item => item.id === id)
  if (!bundle) return <CommunityMissing what="Bundle" />

  const inside = bundle.courseIds.flatMap(courseId => courses.find(other => other.course.id === courseId) ?? [])
  const subjects = [...new Set(inside.flatMap(other => other.course.subject ?? []))]
  const missing = missingFrom(bundle, inLibrary).length
  const total = bundle.courseIds.length
  const maker = bundleMaker(bundle)
  const others = COMMUNITY_BUNDLES.filter(item => item.id !== id)

  return (
    <ItemPage
      testId="community-bundle-page"
      trail={{ label: 'Bundles', path: paths.place('bundles') }}
      picture={tabs ? <BundlePics bundle={bundle} /> : <BundleFan bundle={bundle} />}
      name={bundle.name}
      maker={{ name: maker, path: paths.maker(maker) }}
      about={bundle.description}
      facts={[countOf(total, 'Course')]}
      action={
        missing > 0 ? (
          <Key size="small" width="words" data-testid="community-bundle-add" onClick={() => addBundle.run(bundle)}>
            {addBundle.label(missing, total)}
          </Key>
        ) : (
          seeBundle && (
            <Key size="small" width="words" data-testid="community-bundle-see" onClick={() => seeBundle(bundle)}>
              See in Your Library
            </Key>
          )
        )
      }
      side={
        <SideCard title="Details">
          <Facts
            rows={[
              [subjects.length === 1 ? 'Subject' : 'Subjects', subjects.join(', ')],
              ['Courses', String(total)],
              ['Made By', maker],
              ['In Your Library', !seeBundle ? null : missing === 0 ? 'All of It' : missing === total ? 'Not Yet' : `${total - missing} of ${total}`],
            ]}
          />
        </SideCard>
      }
    >
      <Section title="Inside This Bundle" testId="community-inside">
        {tabs ? <TabRows courses={inside} about byline={false} /> : <CourseRows courses={inside} />}
      </Section>
      {others.length > 0 && (
        <Section title="Other Bundles">
          {tabs ? <BundleCards bundles={others} /> : <BundleGrid bundles={others} />}
        </Section>
      )}
    </ItemPage>
  )
}

export function CommunityMakerPage({ id }: { id: string }) {
  const { courses, inLibrary, paths } = useCommunity()
  const maker = readMakers(courses).find(item => item.name === id)
  if (!maker) return <CommunityMissing what="Maker" />
  const subjects = [...new Set([...maker.courses.map(other => other.course.subject), ...maker.bundles.flatMap(bundle => bundle.courseIds.map(courseId => courses.find(other => other.course.id === courseId)?.course.subject))])].filter(
    (subject): subject is string => Boolean(subject),
  )
  const owned = maker.courses.filter(other => inLibrary.has(other.course.id)).length
  return (
    <ItemPage
      testId="community-maker-page"
      trail={{ label: 'Makers', path: paths.place('makers') }}
      round
      picture={<MakerPicture maker={maker} size={112} />}
      name={maker.name}
      badge={maker.official && <OfficialMark />}
      about={maker.official ? 'The courses that come with Syntax, made by the people who build it.' : 'Shares courses on Community.'}
      facts={[makerFacts(maker)]}
      action={owned > 0 && <Added />}
      side={
        <SideCard title="Teaches">
          <ul className="sx-community-tags">{subjects.map(subject => <li key={subject}>{subject}</li>)}</ul>
        </SideCard>
      }
    >
      {maker.bundles.length > 0 && (
        <Section title="Bundles">
          <BundleGrid bundles={maker.bundles} />
        </Section>
      )}
      {maker.courses.length > 0 && (
        <Section title="Courses">
          <CourseTiles courses={maker.courses} />
        </Section>
      )}
    </ItemPage>
  )
}

function Facts({ rows }: { rows: ReadonlyArray<readonly [string, string | null]> }) {
  return (
    <dl className="sx-community-details">
      {rows.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  )
}
