import { useState } from 'react'
import { BadgeCheck, Check } from 'lucide-react'
import { CourseCover } from '../components/CourseCover'
import type { SiteCourse } from '../courses'
import { logInfo, logWarn } from '../core/log'
import { CourseCard } from '../ui/card'
import { CoverGrid, Row, RowList, Section } from '../ui/page'
import { installOfficialCourseById } from '../courses/installCourse'
import { addBundle, missingFrom, type Bundle } from './bundles'
import { bundleCover, BundleSheet } from './BundleSheet'
import { bundleMaker, type arrangeCommunity, type CommunityLesson } from './community'
import { LessonSheet } from './LessonSheet'

function Official() {
  return <BadgeCheck className="sx-community-official" size={15} strokeWidth={2.2} role="img" aria-label="Official" />
}

/** Things to add, as Modrinth's discover lists them: picture, name by maker, what it is about, and its facts. */
const ARRIVED = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })

function LessonRows({
  lessons,
  inLibrary,
  onOpen,
  arrived,
}: {
  lessons: readonly CommunityLesson[]
  inLibrary: ReadonlySet<string>
  onOpen: (lesson: CommunityLesson) => void
  /** On New: the day each lesson arrived. */
  arrived?: ReadonlyMap<string, string>
}) {
  return (
    <RowList className="sx-community-rows">
      {lessons.map(lesson => {
        const { course, site } = lesson
        const added = inLibrary.has(course.id)
        return (
          <Row
            key={course.id}
            testId={`community-lesson-${course.id}`}
            icon={
              <span className="sx-community-thumb">
                <CourseCover course={course} showBadgeSlot={false} showProgressLine={false} />
              </span>
            }
            title={
              <>
                {course.name} <span className="sx-community-by">by {course.author}</span>
                {course.author === 'Syntax' && <Official />}
              </>
            }
            meta={arrived?.has(course.id) ? `Added ${ARRIVED.format(new Date(arrived.get(course.id)!))} · ${site.quietLine}` : site.quietLine}
            end={
              <>
                <span className="sx-community-facts">
                  {[course.subject, `${course.totalLessons} ${course.totalLessons === 1 ? 'Lesson' : 'Lessons'}`].filter(Boolean).join(' · ')}
                </span>
                {added && <span className="sx-community-added"><Check size={15} strokeWidth={2.4} aria-hidden="true" />Added</span>}
              </>
            }
            onPress={() => onOpen(lesson)}
          />
        )
      })}
    </RowList>
  )
}

export function CommunityView({
  arranged,
  lessons,
  siteById,
  isOffline,
  onStart,
  onSeeBundle,
  onNotice,
}: {
  arranged: ReturnType<typeof arrangeCommunity>
  lessons: readonly CommunityLesson[]
  /** The lessons in the Library, with the learner's place in each. */
  siteById: ReadonlyMap<string, SiteCourse>
  isOffline: boolean
  onStart: (course: SiteCourse, lessonId?: string) => void
  onSeeBundle: (bundle: Bundle) => void
  onNotice?: (message: string) => void
}) {
  const inLibrary = new Set(siteById.keys())
  // What is looked at stays set while its sheet closes, so the sheet never empties on the way out.
  const [lesson, setLesson] = useState<SiteCourse | null>(null)
  const [bundle, setBundle] = useState<Bundle | null>(null)
  const [open, setOpen] = useState<'lesson' | 'bundle' | null>(null)

  const couldNotAdd = (name: string, id: string) => {
    logWarn('library', 'library.community_add_failed', `Could not add ${name}.`, { id })
    onNotice?.(`${name} could not be added. This device may be full.`)
  }

  const addLesson = (course: SiteCourse) => {
    if (!installOfficialCourseById(course.id)) return couldNotAdd(course.name, course.id)
    logInfo('library', 'library.community_lesson_added', `Added "${course.name}" to the Library.`, { courseId: course.id })
    onNotice?.(`${course.name} added to your Library`)
  }

  const addWhole = (next: Bundle) => {
    const adding = missingFrom(next, inLibrary).length
    const failed = addBundle(next, inLibrary)
    if (failed > 0) couldNotAdd(failed === 1 ? '1 lesson' : `${failed} lessons`, next.id)
    logInfo('library', 'library.community_bundle_added', `Added ${adding - failed} lessons from "${next.name}".`, { bundleId: next.id })
    if (adding - failed > 0) onNotice?.(`${adding - failed} lessons from ${next.name} added`)
  }

  const openLesson = ({ site }: CommunityLesson) => {
    setLesson(site)
    setOpen('lesson')
  }

  return (
    <>
      {arranged.featured.length > 0 && (
        <Section title="Featured" testId="library-community-featured">
          <ul className="sx-community-featured">
            {arranged.featured.map(item => (
              <li key={item.course.id}>
                <button
                  type="button"
                  className="sx-community-feature"
                  data-testid={`community-featured-${item.course.id}`}
                  onClick={() => openLesson(item)}
                >
                  <span className="sx-community-feature-cover">
                    <CourseCover course={item.course} showBadgeSlot={false} showProgressLine={false} />
                  </span>
                  <span className="sx-community-feature-words">
                    <span className="sx-community-feature-name">
                      {item.course.name}
                      {item.course.author === 'Syntax' && <Official />}
                    </span>
                    <span className="sx-community-feature-line">{item.site.quietLine}</span>
                    <span className="sx-community-facts">
                      {[item.course.subject, `${item.course.totalLessons} ${item.course.totalLessons === 1 ? 'Lesson' : 'Lessons'}`].filter(Boolean).join(' · ')}
                      {inLibrary.has(item.course.id) && ' · Added'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {arranged.newest.length > 0 && (
        <Section title="New" testId="library-community-new">
          <LessonRows
            lessons={arranged.newest.map(item => item.lesson)}
            inLibrary={inLibrary}
            onOpen={openLesson}
            arrived={new Map(arranged.newest.map(item => [item.lesson.course.id, item.date]))}
          />
        </Section>
      )}

      {arranged.bundles.length > 0 && (
        <Section title="Bundles" testId="library-community-bundles">
          <CoverGrid>
            {arranged.bundles.map(item => (
              <CourseCard
                key={item.id}
                course={{ ...bundleCover(item), name: item.name }}
                showProgressLine={false}
                meta={
                  <span className="sx-library-made-by">
                    <span>by {bundleMaker(item)} · {item.courseIds.length} Lessons</span>
                    {item.standing === 'official' && <Official />}
                  </span>
                }
                testId={`community-bundle-${item.id}`}
                onClick={() => {
                  setBundle(item)
                  setOpen('bundle')
                }}
              />
            ))}
          </CoverGrid>
        </Section>
      )}

      {arranged.newToYou.length > 0 && (
        <Section title="Lessons to Add" testId="library-community-lessons">
          <LessonRows lessons={arranged.newToYou} inLibrary={inLibrary} onOpen={openLesson} />
        </Section>
      )}

      {arranged.alreadyHere.length > 0 && (
        <Section title="In Your Library" testId="library-community-added">
          <LessonRows lessons={arranged.alreadyHere} inLibrary={inLibrary} onOpen={openLesson} />
        </Section>
      )}

      <p className="sx-library-note" data-testid="library-community-note">
        {isOffline
          ? 'You are offline. These come with Syntax, so you can still add them.'
          : 'The bundles are samples for now. Lessons made by other people arrive when the community opens.'}
      </p>

      {lesson && (
        <LessonSheet
          course={siteById.get(lesson.id) ?? lesson}
          open={open === 'lesson'}
          inLibrary={inLibrary.has(lesson.id)}
          onClose={() => setOpen(null)}
          onAdd={addLesson}
          onStart={onStart}
        />
      )}
      {bundle && (
        <BundleSheet
          bundle={bundle}
          open={open === 'bundle'}
          inLibrary={inLibrary}
          nameOf={id => lessons.find(item => item.course.id === id)?.course.name ?? 'Lesson'}
          onClose={() => setOpen(null)}
          onAdd={addWhole}
          onSee={next => {
            setOpen(null)
            onSeeBundle(next)
          }}
        />
      )}
    </>
  )
}
