import { useState } from 'react'
import { shelfOf } from '@syntax-platform/course'
import { Check, Users } from 'lucide-react'
import { getNextLessonForCourse, isOfficial } from '../courses'
import { kindName, previewLine } from '../create/pagePreview'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { getCourseState } from '../library/libraryModel'
import { LessonPicture } from '../pixelCards/LessonTile'
import { Island } from '../ui/island'
import { Key } from '../ui/key'
import { pressLink, Row, RowList, Section } from '../ui/page'
import { CapsuleControl } from '../ui/tabs'
import { COMMUNITY_BUNDLES, missingFrom } from './bundles'
import { ARRIVED_ON, bundleMaker, countOf, dayOf, formatCount, learnersOf, type CommunityCourse } from './community'
import { OfficialMark } from '../components/OfficialMark'
import { BundleCards, BundlePics, CourseRows, Face, SideCard } from './CommunityCards'
import { useCommunity } from './communityHost'
import { CommunityMissing } from './CommunityStates'
import { ItemPage } from './ItemPage'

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

type CourseTab = 'overview' | 'pictures' | 'lessons'

export function CommunityCoursePage({ id }: { id: string }) {
  const { courses, mine, paths, go, addCourse, start } = useCommunity()
  const [tab, setTab] = useState<CourseTab>('overview')
  const item = courses.find(other => other.course.id === id)
  if (!item) return <CommunityMissing what="Course" />

  const { site } = item
  const added = mine.get(id)
  const course = added ? siteCourseToLibraryCourse(added) : item.course
  const finished = new Set(added?.progress.completedLessonIds)
  const allPages = site.lessons.flatMap((step, lessonIdx) =>
    (step.pages ?? []).map((page, pageIdx) => ({
      lessonId: step.id,
      lessonName: step.name,
      lessonNum: lessonIdx + 1,
      pageNum: pageIdx + 1,
      page,
    })),
  )
  const pages = allPages.length
  const learners = learnersOf(id)
  const does = [...new Set(allPages.map(entry => entry.page.kind))].flatMap(kind => DOES[kind] ?? [])
  const bundles = COMMUNITY_BUNDLES.filter(bundle => bundle.courseIds.includes(id))
  const arrived = ARRIVED_ON.get(id)
  const more = alike(item, courses)
  const maker = site.author ? { name: site.author, path: paths.maker(site.author) } : undefined
  const official = isOfficial(site)

  return (
    <ItemPage
      testId="community-course-page"
      trail={{ label: 'Courses', path: paths.place('courses') }}
      picture={<LessonPicture lesson={item.course} size="large" />}
      name={site.name}
      badge={official && <OfficialMark />}
      maker={maker}
      about={site.quietLine}
      facts={[`${formatCount(learners)} Learners`, countOf(site.lessons.length, 'Lesson'), site.subject].filter((fact): fact is string => Boolean(fact))}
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
          {maker && (
            <SideCard title="Maker">
              <a
                className="cp-side-maker"
                href={`#${maker.path}`}
                onClick={event => pressLink(event, () => go(maker.path))}
                data-testid="community-side-maker"
              >
                <Face name={maker.name} size={42} />
                <span className="cp-side-maker-words">
                  <span className="cp-side-maker-name">
                    <span>{maker.name}</span>
                    {official && <OfficialMark size={14} />}
                  </span>
                  <span className="cp-side-maker-role">{official ? 'Official Syntax Team' : 'Course Maker'}</span>
                </span>
              </a>
            </SideCard>
          )}
          <SideCard title="About This Course">
            <Facts
              rows={[
                ['Learners', `${learners.toLocaleString()} playing`],
                ['Subject', site.subject],
                ['Lessons', String(site.lessons.length)],
                ['Pages', pages > 0 ? String(pages) : null],
                ['New On', arrived ? dayOf(arrived) : null],
                ['In Your Library', start ? (added ? 'Yes' : 'Not Yet') : null],
              ]}
            />
          </SideCard>
          {does.length > 0 && (
            <SideCard title="Interactive Parts">
              <ul className="sx-community-tags">{does.map(word => <li key={word}>{word}</li>)}</ul>
            </SideCard>
          )}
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
      <div className="cp-course-subtabs">
        <CapsuleControl
          choices={[
            { value: 'overview', label: 'Description' },
            { value: 'pictures', label: 'Pictures', count: pages > 0 ? pages : undefined },
            { value: 'lessons', label: 'Lessons', count: site.lessons.length },
          ]}
          value={tab}
          onChange={setTab}
          ariaLabel="Course Sections"
          testId="community-course-tabs"
        />
      </div>

      {tab === 'overview' && (
        <div className="cp-course-overview">
          <Island as="section" className="cp-overview-card">
            <h2 className="cp-overview-heading">About {site.name}</h2>
            <p className="cp-overview-body">{site.quietLine}</p>
            <p className="cp-overview-meta">
              <Users size={15} strokeWidth={2} aria-hidden="true" />
              <span>{learners.toLocaleString()} learners have opened this course across {countOf(site.lessons.length, 'lesson')}.</span>
            </p>
          </Island>

          {allPages.length > 0 && (
            <Section
              title="Pictures"
              href={undefined}
              onOpen={() => setTab('pictures')}
            >
              <div className="cp-gallery-grid">
                {allPages.slice(0, 4).map(entry => (
                  <div key={`${entry.lessonId}-${entry.page.id}`} className="cp-gallery-shot">
                    <div className="cp-gallery-shot-top">
                      <span>Lesson {entry.lessonNum} · Page {entry.pageNum}</span>
                      <span className="cp-tag">{kindName(entry.page.kind)}</span>
                    </div>
                    <PageShotPreview page={entry.page} />
                  </div>
                ))}
              </div>
            </Section>
          )}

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
              <CourseRows courses={more} />
            </Section>
          )}
        </div>
      )}

      {tab === 'pictures' && (
        <div className="cp-gallery-grid is-full" data-testid="community-course-pictures">
          {allPages.map(entry => (
            <div key={`${entry.lessonId}-${entry.page.id}`} className="cp-gallery-shot">
              <div className="cp-gallery-shot-top">
                <span>Lesson {entry.lessonNum}: {entry.lessonName}</span>
                <span className="cp-tag">{kindName(entry.page.kind)}</span>
              </div>
              <PageShotPreview page={entry.page} />
            </div>
          ))}
        </div>
      )}

      {tab === 'lessons' && (
        <Section title="All Lessons" testId="community-inside">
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
      picture={<BundlePics bundle={bundle} />}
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
        <CourseRows courses={inside} about byline={false} />
      </Section>
      {others.length > 0 && (
        <Section title="Other Bundles">
          <BundleCards bundles={others} />
        </Section>
      )}
    </ItemPage>
  )
}

function PageShotPreview({ page }: { page: { kind: string; task?: string; input?: unknown } }) {
  const input = (page.input && typeof page.input === 'object' ? page.input : {}) as Record<string, unknown>
  const line = previewLine(input, page.task)
  const choices = Array.isArray(input.choices)
    ? (input.choices as Array<{ label?: unknown; text?: unknown }>).slice(0, 2)
    : []
  return (
    <div className="cp-shot-preview">
      <p className="cp-shot-line">{line}</p>
      {choices.length > 0 && (
        <div className="cp-shot-choices">
          {choices.map((c, idx) => (
            <span key={idx} className="cp-shot-chip">
              {String(c.label ?? c.text ?? '')}
            </span>
          ))}
        </div>
      )}
      {page.kind === 'plot' && (
        <svg viewBox="0 0 120 34" className="cp-shot-plot" aria-hidden="true">
          <path d="M6 28H114M6 4V28" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.4" fill="none" />
          <path d="M10 26C32 24 48 16 64 9C82 2 98 6 112 4" stroke="var(--sx-accent)" strokeWidth="2" fill="none" />
        </svg>
      )}
    </div>
  )
}

function Facts({ rows }: { rows: ReadonlyArray<readonly [string, string | null]> }) {
  return (
    <dl className="sx-community-details">
      {rows.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  )
}
