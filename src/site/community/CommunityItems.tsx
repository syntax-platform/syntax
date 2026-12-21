import { useMemo, useState } from 'react'
import { shelfOf, type PageDoc } from '@syntax-platform/course'
import { Check } from 'lucide-react'
import { getNextLessonForCourse, isOfficial } from '../courses'
import { siteCourseKinds } from '../course/kinds'
import { CourseArtboard } from '../create/aiWindow/CourseArtboard'
import type { CardPage } from '../create/aiWindow/mcpBridge'
import '../create/aiWindow/artboard.css'
import { kindName } from '../create/pagePreview'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { getCourseState } from '../library/libraryModel'
import { LessonPicture } from '../pixelCards/LessonTile'
import { Dialog } from '../ui/dialog'
import { Key } from '../ui/key'
import { pressLink, Row, RowList, Section } from '../ui/page'
import { CapsuleControl } from '../ui/tabs'
import { COMMUNITY_BUNDLES, missingFrom } from './bundles'
import { ARRIVED_ON, bundleMaker, countOf, dayOf, type CommunityCourse } from './community'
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

interface VisualPageEntry {
  lessonId: string
  lessonName: string
  lessonNum: number
  pageNum: number
  cardPage: CardPage
}

/** Rank page kinds by visual richness so Pictures shows the most visual interactive pages first (3 to 6). */
const VISUAL_RANK: Record<string, number> = {
  plot: 8,
  'build-from-tiles': 7,
  'match-pairs': 6,
  'put-in-order': 5,
  keypad: 4,
  'choose-many': 3,
  'choose-one': 2,
  text: 1,
}

function pickVisualPages(entries: readonly VisualPageEntry[], limit = 6): VisualPageEntry[] {
  if (entries.length <= limit) return [...entries]
  const scored = entries.map((entry, idx) => ({
    entry,
    idx,
    rank: VISUAL_RANK[entry.cardPage.page.kind] ?? 1,
  }))
  // Prefer high visual rank while spreading across lessons so the gallery shows the whole course.
  const picked: VisualPageEntry[] = []
  const usedLessons = new Set<string>()
  const byRank = [...scored].sort((a, b) => b.rank - a.rank || a.idx - b.idx)
  for (const item of byRank) {
    if (picked.length >= limit) break
    if (!usedLessons.has(item.entry.lessonId)) {
      picked.push(item.entry)
      usedLessons.add(item.entry.lessonId)
    }
  }
  for (const item of byRank) {
    if (picked.length >= limit) break
    if (!picked.includes(item.entry)) picked.push(item.entry)
  }
  return picked.sort((a, b) => a.lessonNum - b.lessonNum || a.pageNum - b.pageNum)
}

export function CommunityCoursePage({ id }: { id: string }) {
  const { courses, mine, paths, go, addCourse, start } = useCommunity()
  const [tab, setTab] = useState<CourseTab>('overview')
  const [lightbox, setLightbox] = useState<VisualPageEntry | null>(null)
  const item = courses.find(other => other.course.id === id)
  if (!item) return <CommunityMissing what="Course" />

  const { site } = item
  const added = mine.get(id)
  const course = added ? siteCourseToLibraryCourse(added) : item.course
  const finished = new Set(added?.progress.completedLessonIds)
  const allPages: VisualPageEntry[] = useMemo(
    () =>
      site.lessons.flatMap((step, lessonIdx) =>
        (step.pages ?? []).map((page, pageIdx) => {
          const parsed = siteCourseKinds.get(page.kind)?.input?.safeParse(page.input)
          const normalizedPage = (parsed?.success ? { ...page, input: parsed.data } : page) as PageDoc
          return {
            lessonId: step.id,
            lessonName: step.name,
            lessonNum: lessonIdx + 1,
            pageNum: pageIdx + 1,
            cardPage: { lessonId: step.id, lessonName: step.name, page: normalizedPage },
          }
        }),
      ),
    [site.lessons],
  )
  const visualPages = useMemo(() => pickVisualPages(allPages, 6), [allPages])
  const pages = allPages.length
  const subject = shelfOf(site.subject)
  const does = [...new Set(allPages.map(entry => entry.cardPage.page.kind))].flatMap(kind => DOES[kind] ?? [])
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
      facts={[subject, countOf(site.lessons.length, 'Lesson'), pages > 0 ? countOf(pages, 'Page') : null].filter((fact): fact is string => Boolean(fact))}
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
          <SideCard title="Details">
            <Facts
              rows={[
                ['Subject', subject],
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
            { value: 'overview', label: 'Overview' },
            { value: 'pictures', label: 'Pictures', count: visualPages.length > 0 ? visualPages.length : undefined },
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
          {visualPages.length > 0 && (
            <Section
              title="Pictures"
              href={undefined}
              onOpen={() => setTab('pictures')}
            >
              <div className="cp-pic-grid">
                {visualPages.slice(0, 3).map(entry => (
                  <DrawnPageThumb
                    key={`${entry.lessonId}-${entry.cardPage.page.id}`}
                    entry={entry}
                    onOpen={() => setLightbox(entry)}
                  />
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
        <div className="cp-pic-grid" data-testid="community-course-pictures">
          {visualPages.map(entry => (
            <DrawnPageThumb
              key={`${entry.lessonId}-${entry.cardPage.page.id}`}
              entry={entry}
              onOpen={() => setLightbox(entry)}
            />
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

      <Dialog
        open={lightbox !== null}
        title={lightbox ? `Lesson ${lightbox.lessonNum}: ${lightbox.lessonName}` : ''}
        onClose={() => setLightbox(null)}
        testId="community-picture-dialog"
      >
        {lightbox && (
          <div className="cp-pic-dialog-body">
            <CourseArtboard
              item={lightbox.cardPage}
              pageNumber={lightbox.pageNum}
              isBuilding={false}
              isSelected={false}
              isProblem={false}
              isSolved={false}
              aiLabel=""
              editMode={false}
              panMode={false}
              onSaveOverride={() => {}}
              onSolved={() => {}}
              onFocusBoard={() => {}}
            />
          </div>
        )}
      </Dialog>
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

function DrawnPageThumb({ entry, onOpen }: { entry: VisualPageEntry; onOpen: () => void }) {
  return (
    <button
      type="button"
      className="cp-pic-thumb"
      onClick={onOpen}
      aria-label={`Open picture of Lesson ${entry.lessonNum}, Page ${entry.pageNum} (${kindName(entry.cardPage.page.kind)})`}
      data-testid={`community-pic-${entry.lessonId}-${entry.cardPage.page.id}`}
    >
      <span className="cp-pic-stage" aria-hidden="true">
        <span className="cp-pic-scale">
          <CourseArtboard
            item={entry.cardPage}
            pageNumber={entry.pageNum}
            isBuilding={false}
            isSelected={false}
            isProblem={false}
            isSolved={false}
            aiLabel=""
            editMode={false}
            panMode={false}
            onSaveOverride={() => {}}
            onSolved={() => {}}
            onFocusBoard={() => {}}
          />
        </span>
      </span>
      <span className="cp-pic-foot">
        <span className="cp-pic-where">Lesson {entry.lessonNum} · Page {entry.pageNum}</span>
        <span className="cp-tag">{kindName(entry.cardPage.page.kind)}</span>
      </span>
    </button>
  )
}

function Facts({ rows }: { rows: ReadonlyArray<readonly [string, string | null]> }) {
  return (
    <dl className="sx-community-details">
      {rows.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  )
}
