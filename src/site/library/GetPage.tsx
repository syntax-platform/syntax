import { m } from 'framer-motion'
import { Check } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useAccountState } from '../account/accountState'
import { findSavedCourse, getNextLessonForCourse, savedToSiteCourse, useSiteCourses, type SiteCourse } from '../courses'
import { addBundle, BUNDLES, missingFrom } from '../courses/bundles'
import { findSyntaxCourse } from '../courses/courseLink'
import { installOfficialCourseById } from '../courses/installCourse'
import { coursesFromSyntax } from '../courses/published'
import { logInfo, logWarn } from '../core/log'
import { LessonPicture } from '../pixelCards/LessonTile'
import { Key } from '../ui/key'
import { PageWait } from '../ui/loading'
import { siteCourseToLibraryCourse } from './libraryData'
import './getPage.css'

type Kind = 'course' | 'bundle'

/** What came of a shared link: added now, there already, nothing to be found, out of reach, or not added. */
type Outcome =
  | { kind: 'added' | 'had'; name: string; courses: readonly SiteCourse[]; bundleId?: string }
  | { kind: 'missing' }
  | { kind: 'offline' }
  | { kind: 'failed'; name: string }

const countOf = (n: number) => `${n} ${n === 1 ? 'Course' : 'Courses'}`

/** A course someone published, or one of your own that is not in this Library: the server is asked for it. */
async function takePublished(id: string, email: string | undefined): Promise<Outcome> {
  const answer = await findSyntaxCourse(id, email)
  if (answer.kind === 'problem') return answer.offline ? { kind: 'offline' } : { kind: 'missing' }
  let savedId: string
  if (answer.kind === 'have') savedId = answer.id
  else {
    const added = answer.course.add()
    if (!added.ok) return { kind: 'failed', name: answer.course.name }
    savedId = added.id
    logInfo('library', 'library.link_course_added', `Added "${answer.course.name}" from a shared link.`, { courseId: savedId, source: 'link' })
  }
  const record = findSavedCourse(savedId)
  if (!record) return { kind: 'missing' }
  const course = savedToSiteCourse(record)
  return { kind: answer.kind === 'have' ? 'had' : 'added', name: course.name, courses: [course] }
}

/** Syntax's own courses and bundles are on this device, so they are added at once. */
function take(kind: Kind, id: string, mine: ReadonlySet<string>, email: string | undefined): Outcome | Promise<Outcome> {
  let own: SiteCourse[]
  try {
    own = coursesFromSyntax()
  } catch (error) {
    logWarn('library', 'library.get_unreadable', "Syntax's own courses could not be read to add from them.", { kind, id, error: String(error) })
    return { kind: 'missing' }
  }
  const byId = new Map(own.map(course => [course.id, course]))

  if (kind === 'course') {
    const course = byId.get(id)
    if (!course) return takePublished(id, email)
    if (mine.has(id)) return { kind: 'had', name: course.name, courses: [course] }
    if (!installOfficialCourseById(id)) return { kind: 'failed', name: course.name }
    logInfo('library', 'library.link_course_added', `Added "${course.name}" from a shared link.`, { courseId: id, source: 'link' })
    return { kind: 'added', name: course.name, courses: [course] }
  }

  const bundle = BUNDLES.find(item => item.id === id)
  if (!bundle) return { kind: 'missing' }
  const inside = bundle.courseIds.flatMap(courseId => byId.get(courseId) ?? [])
  const missing = missingFrom(bundle, mine).length
  if (missing === 0) return { kind: 'had', name: bundle.name, courses: inside, bundleId: id }
  const refused = addBundle(bundle, mine)
  if (refused === missing) return { kind: 'failed', name: bundle.name }
  logInfo('library', 'library.link_bundle_added', `Added ${missing - refused} courses from "${bundle.name}" from a shared link.`, { bundleId: id, refused })
  return { kind: 'added', name: bundle.name, courses: inside, bundleId: id }
}

/**
 * What each link did, for a little while. The screen can be drawn again as the site settles around it (a route
 * loading, the Library refreshing), and it must still say Added, not Already in Your Library, for what it just added.
 */
const lately = new Map<string, { outcome: Outcome | Promise<Outcome>; at: number }>()
const LATELY_MS = 30_000

function said(kind: Kind, id: string, outcome: Outcome): Outcome {
  if (outcome.kind === 'missing') logWarn('library', 'library.get_missing', 'A shared link named something that is not there.', { kind, id })
  if (outcome.kind === 'failed') logWarn('library', 'library.link_add_failed', `Could not add ${outcome.name}.`, { kind, id })
  return outcome
}

function takeOnce(kind: Kind, id: string, mine: ReadonlySet<string>, email: string | undefined, attempt: number): Outcome | Promise<Outcome> {
  const key = `${kind}:${id}:${attempt}`
  const kept = lately.get(key)
  if (kept && Date.now() - kept.at < LATELY_MS) return kept.outcome
  const taken = take(kind, id, mine, email)
  const outcome = taken instanceof Promise
    ? taken.catch((error): Outcome => {
        logWarn('library', 'library.get_unreadable', 'A shared link could not be opened.', { kind, id, error: String(error) })
        return { kind: 'missing' }
      }).then(result => said(kind, id, result))
    : said(kind, id, taken)
  lately.set(key, { outcome, at: Date.now() })
  return outcome
}

/**
 * Where a shared link hands something over (`/get/course/<id>`, `/get/bundle/<id>`, DECISIONS N99). It is
 * added the moment the screen opens, and the screen shows it happen: the course drops into its place in the Library,
 * the place lights, and a tick lands on it. Then one key to start, and the way to the Library.
 */
export function GetPage({ kind, id, onNavigate }: { kind: Kind; id: string; onNavigate: (path: string) => void }) {
  const { courses } = useSiteCourses()
  const { account } = useAccountState()
  const [attempt, setAttempt] = useState(0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const taken = useRef('')

  // Before the first picture, so there is nothing to wait for.
  useLayoutEffect(() => {
    // Once for each try, though React runs an effect twice while developing.
    const now = `${kind}:${id}:${attempt}`
    if (taken.current === now) return
    taken.current = now
    const result = takeOnce(kind, id, new Set(courses.map(course => course.id)), account?.email, attempt && Date.now())
    if (!(result instanceof Promise)) return setOutcome(result)
    setOutcome(null)
    // Another link, or another try, has taken its place by the time a late answer comes.
    void result.then(answer => taken.current === now && setOutcome(answer))
    // Only a new try takes again; the Library changing because of this one must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, kind, id])

  if (!outcome) return <PageWait label="Adding the Course" />

  if (outcome.kind === 'offline') {
    return (
      <div className="sx-get" data-testid="get-offline" role="alert">
        <h1 className="sx-get-title">You Are Offline</h1>
        <p className="sx-get-line">Connect to the internet, then try this link again.</p>
        <div className="sx-get-keys">
          <Key width="words" onClick={() => setAttempt(n => n + 1)} data-testid="get-try-again">Try Again</Key>
          <Key width="words" tone="quiet" onClick={() => onNavigate('/library')}>Go to Your Library</Key>
        </div>
      </div>
    )
  }

  if (outcome.kind === 'missing') {
    return (
      <div className="sx-get" data-testid="get-missing">
        <h1 className="sx-get-title">{kind === 'course' ? 'This Course Could Not Be Found' : 'This Bundle Could Not Be Found'}</h1>
        <p className="sx-get-line">The link may be old, or it may have been taken down. Your Library is as it was.</p>
        <div className="sx-get-keys">
          <Key width="words" onClick={() => onNavigate('/library')}>Go to Your Library</Key>
          {kind === 'course' && <Key width="words" tone="quiet" onClick={() => setAttempt(n => n + 1)} data-testid="get-try-again">Try Again</Key>}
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
  const first = courses.find(course => course.id === outcome.courses[0]?.id)
  const start = (course: SiteCourse) => {
    logInfo('course', 'course.opened', `Opened "${course.name}" after adding it.`, { courseId: course.id, source: 'link' })
    onNavigate(`/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(getNextLessonForCourse(course).lessonId)}`)
  }
  const shown = outcome.courses.slice(0, 3)
  const title = outcome.bundleId
    ? `${countOf(outcome.courses.length)} ${added ? 'Added' : 'Already in Your Library'}`
    : added ? 'Added to Your Library' : 'Already in Your Library'

  return (
    <div className="sx-get" data-testid="get-page" data-outcome={outcome.kind}>
      <div className="sx-get-stage" data-count={shown.length}>
        {added && <span className="sx-get-place" aria-hidden="true" />}
        {added && <m.span className="sx-get-glow" aria-hidden="true" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: [0, 0.9, 0], scale: [0.7, 1, 1.25] }} transition={{ delay: 0.42, duration: 0.9, ease: 'easeOut' }} />}
        {shown.map((item, index) => (
          <m.span
            key={item.id}
            className="sx-get-course"
            style={{ '--fan': index - (shown.length - 1) / 2 } as CSSProperties}
            initial={added ? { opacity: 0, y: -90, rotate: -6, scale: 1.08 } : false}
            animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
            transition={{ delay: index * 0.09, type: 'spring', stiffness: 260, damping: 19, mass: 0.9 }}
          >
            <LessonPicture lesson={siteCourseToLibraryCourse(item)} size="large" />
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
