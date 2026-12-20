import { m } from 'framer-motion'
import { Check } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { addBundle, COMMUNITY_BUNDLES, missingFrom } from '../community/bundles'
import { countOf, readCommunityCourses, type CommunityCourse } from '../community/community'
import { getNextLessonForCourse, useSiteCourses, type SiteCourse } from '../courses'
import { installOfficialCourseById } from '../courses/installCourse'
import { logInfo, logWarn } from '../core/log'
import { LessonPicture } from '../pixelCards/LessonTile'
import { Key } from '../ui/key'
import './getPage.css'

type Kind = 'course' | 'bundle'

/** What came of taking something from Community: added now, there already, not on Community, or not added. */
type Outcome =
  | { kind: 'added' | 'had'; name: string; courses: readonly CommunityCourse[]; bundleId?: string }
  | { kind: 'missing' }
  | { kind: 'failed'; name: string }

function take(kind: Kind, id: string, mine: ReadonlySet<string>): Outcome {
  let community: CommunityCourse[]
  try {
    community = readCommunityCourses()
  } catch (error) {
    logWarn('library', 'library.get_unreadable', 'Community could not be read to add from it.', { kind, id, error: String(error) })
    return { kind: 'missing' }
  }
  const byId = new Map(community.map(item => [item.course.id, item]))

  if (kind === 'course') {
    const item = byId.get(id)
    if (!item) return { kind: 'missing' }
    if (mine.has(id)) return { kind: 'had', name: item.site.name, courses: [item] }
    if (!installOfficialCourseById(id)) return { kind: 'failed', name: item.site.name }
    logInfo('library', 'library.community_course_added', `Added "${item.site.name}" from the Community website.`, { courseId: id, source: 'community-site' })
    return { kind: 'added', name: item.site.name, courses: [item] }
  }

  const bundle = COMMUNITY_BUNDLES.find(item => item.id === id)
  if (!bundle) return { kind: 'missing' }
  const inside = bundle.courseIds.flatMap(courseId => byId.get(courseId) ?? [])
  const missing = missingFrom(bundle, mine).length
  if (missing === 0) return { kind: 'had', name: bundle.name, courses: inside, bundleId: id }
  const refused = addBundle(bundle, mine)
  if (refused === missing) return { kind: 'failed', name: bundle.name }
  logInfo('library', 'library.community_bundle_added', `Added ${missing - refused} courses from "${bundle.name}" from the Community website.`, { bundleId: id, refused })
  return { kind: 'added', name: bundle.name, courses: inside, bundleId: id }
}

/**
 * What each link did, for a little while. The screen can be drawn again as the site settles around it (a route
 * loading, the Library refreshing), and it must still say Added, not Already in Your Library, for what it just added.
 */
const lately = new Map<string, { outcome: Outcome; at: number }>()
const LATELY_MS = 30_000

function takeOnce(kind: Kind, id: string, mine: ReadonlySet<string>, attempt: number): Outcome {
  const key = `${kind}:${id}:${attempt}`
  const kept = lately.get(key)
  if (kept && Date.now() - kept.at < LATELY_MS) return kept.outcome
  const outcome = take(kind, id, mine)
  if (outcome.kind === 'missing') logWarn('library', 'library.get_missing', 'A Community link named something that is not there.', { kind, id })
  if (outcome.kind === 'failed') logWarn('library', 'library.community_add_failed', `Could not add ${outcome.name}.`, { kind, id, source: 'community-site' })
  lately.set(key, { outcome, at: Date.now() })
  return outcome
}

/**
 * Where the Community website hands something over (`#/get/course/<id>`, `#/get/bundle/<id>`, DECISIONS N99; older links say `lesson` for `course`). It is
 * added the moment the screen opens, and the screen shows it happen: the course drops into its place in the Library,
 * the place lights, and a tick lands on it. Then one key to start, and the way to the Library.
 */
export function GetPage({ kind, id, samples, onNavigate }: { kind: Kind; id: string; samples?: boolean; onNavigate: (path: string) => void }) {
  const { courses } = useSiteCourses({ samples })
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [attempt, setAttempt] = useState(0)
  const taken = useRef(-1)

  useEffect(() => {
    // Once for each try, though React runs an effect twice while developing.
    if (taken.current === attempt) return
    const first = taken.current === -1
    taken.current = attempt
    const result = takeOnce(kind, id, new Set(courses.map(course => course.id)), first ? 0 : Date.now())
    setOutcome(result)
    // Only a new try takes again; the Library changing because of this one must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, kind, id])

  if (!outcome) return <div className="sx-get" aria-busy="true" />

  if (outcome.kind === 'missing') {
    return (
      <div className="sx-get" data-testid="get-missing">
        <h1 className="sx-get-title">{kind === 'course' ? 'This Course Is Not on Community' : 'This Bundle Is Not on Community'}</h1>
        <p className="sx-get-line">The link may be old, or it may have been taken down. Your Library is as it was.</p>
        <div className="sx-get-keys">
          <Key width="words" onClick={() => onNavigate('/library')}>Go to Your Library</Key>
        </div>
      </div>
    )
  }

  if (outcome.kind === 'failed') {
    return (
      <div className="sx-get" data-testid="get-failed" role="alert">
        <h1 className="sx-get-title">{outcome.name} Could Not Be Added</h1>
        <p className="sx-get-line">This device may be out of room. Free some space, then try again.</p>
        <div className="sx-get-keys">
          <Key width="words" onClick={() => setAttempt(n => n + 1)} data-testid="get-try-again">Try Again</Key>
          <Key width="words" tone="quiet" onClick={() => onNavigate('/library')}>Go to Your Library</Key>
        </div>
      </div>
    )
  }

  const added = outcome.kind === 'added'
  const first = courses.find(course => course.id === outcome.courses[0]?.course.id)
  const start = (course: SiteCourse) => {
    logInfo('course', 'course.opened', `Opened "${course.name}" after adding it.`, { courseId: course.id, source: 'community-site' })
    onNavigate(`/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(getNextLessonForCourse(course).lessonId)}`)
  }
  const shown = outcome.courses.slice(0, 3)
  const title = outcome.bundleId
    ? `${countOf(outcome.courses.length, 'Course')} ${added ? 'Added' : 'Already in Your Library'}`
    : added ? 'Added to Your Library' : 'Already in Your Library'

  return (
    <div className="sx-get" data-testid="get-page" data-outcome={outcome.kind}>
      <div className="sx-get-stage" data-count={shown.length}>
        {added && <span className="sx-get-place" aria-hidden="true" />}
        {added && <m.span className="sx-get-glow" aria-hidden="true" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: [0, 0.9, 0], scale: [0.7, 1, 1.25] }} transition={{ delay: 0.42, duration: 0.9, ease: 'easeOut' }} />}
        {shown.map((item, index) => (
          <m.span
            key={item.course.id}
            className="sx-get-course"
            style={{ '--fan': index - (shown.length - 1) / 2 } as CSSProperties}
            initial={added ? { opacity: 0, y: -90, rotate: -6, scale: 1.08 } : false}
            animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
            transition={{ delay: index * 0.09, type: 'spring', stiffness: 260, damping: 19, mass: 0.9 }}
          >
            <LessonPicture lesson={item.course} size="large" />
          </m.span>
        ))}
        <m.span
          className="sx-get-tick"
          aria-hidden="true"
          initial={added ? { opacity: 0, scale: 0.3 } : false}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5 + shown.length * 0.06, type: 'spring', stiffness: 420, damping: 16 }}
        >
          <Check size={22} strokeWidth={3} />
        </m.span>
      </div>
      <m.div
        className="sx-get-words"
        initial={added ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.36, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <h1 className="sx-get-title" role="status">{title}</h1>
        <p className="sx-get-line">{outcome.name}</p>
        <div className="sx-get-keys">
          {first && (
            <Key width="words" onClick={() => start(first)} data-testid="get-start">
              {first.progress.completedLessonIds.length > 0 ? 'Continue' : 'Start'}
            </Key>
          )}
          <Key
            width="words"
            tone="quiet"
            data-testid="get-library"
            onClick={() => onNavigate(outcome.bundleId ? `/library?bundle=${encodeURIComponent(outcome.bundleId)}` : '/library')}
          >
            See Your Library
          </Key>
        </div>
      </m.div>
    </div>
  )
}
