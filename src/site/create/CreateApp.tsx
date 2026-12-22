import type { NavigateOptions } from '../shell/place'
import { saveCourseOnServer } from '../courses/serverCourses'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { LayoutGroup } from 'framer-motion'
import { useLocation, useSearch } from 'wouter'
import { newCourseId, sharesLesson } from '../courses/courseIds'
import { installSiteExtension, readInstalledExtensions } from '../courses/deviceStore'
import { resolveSharedCourseCoverStyle } from '../components/courseColors'
import { logInfo, logWarn } from '../core/log'
import { notify } from '../notice/notify'
import { markHasHadCourse } from '../welcome/hadCourse'
import type { Draft, DraftStore } from './contract'
import { draftStore as defaultStore } from './drafts'
import { YourCoursesScreen } from './YourCoursesScreen'
import { LoadingBlock } from '../ui/loading'
import { parseCreateLocation } from './createPlace'
import { FirstTime } from './FirstTime'
import { useWaitForAi } from './connect/useWaitForAi'
import { useMakes } from './useMakes'
import './create.css'
import './firstTime.css'

// Both draw pages of lessons, and the maths they need is large: the page itself is here at once.
const CreateSpace = lazy(() => import('./space/CreateSpace').then(mod => ({ default: mod.CreateSpace })))
const CourseFlow = lazy(() => import('./flow').then(mod => ({ default: mod.CourseFlow })))

export interface CreateAppProps {
  onNavigate: (path: string, options?: NavigateOptions) => void
  store?: DraftStore
  /** Frozen departing address passed while sliding back to Home so leaving frames never flash missing. */
  location?: string
  search?: string
}

export function CreateApp({
  onNavigate,
  store = defaultStore,
  location: locationProp,
  search: searchProp,
}: CreateAppProps) {
  const [routerLocation] = useLocation()
  const routerSearch = useSearch()
  const location = locationProp ?? routerLocation
  const search = searchProp ?? routerSearch
  const [version, setVersion] = useState(0)
  const [libraryProblem, setLibraryProblem] = useState<string | null>(null)
  // While leaving Create for Home or another page, keep drawing the last Create step so it never flashes missing.
  const onCreate = location === '/create' || location.startsWith('/create/')
  const lastCreate = useRef({ location, search })
  if (onCreate) lastCreate.current = { location, search }
  const activeLocation = onCreate ? location : lastCreate.current.location
  const activeSearch = onCreate ? search : lastCreate.current.search
  const screen = parseCreateLocation(activeLocation)
  const params = new URLSearchParams(activeSearch.startsWith('?') ? activeSearch.slice(1) : activeSearch)
  const publishId = params.get('publish')?.trim() || null
  const courseId = publishId || params.get('course')?.trim() || null
  const known = useMakes()
  const makes = courseId ? true : known
  const connecting = screen.kind === 'connect' ? screen.ai : null
  // Here and not in the steps: the moment an AI connects this page turns into a person's own place, and the steps are gone.
  useWaitForAi(onCreate && connecting !== null, () => onNavigate('/create', { replace: true }))

  useEffect(() => store.subscribe(() => setVersion(value => value + 1)), [store])

  const drafts = useMemo(() => store.list(), [store, version])

  const draft = screen.kind === 'course' ? store.get(screen.id) : undefined

  /** The Library copy this draft made. Two drafts could once be saved over each other under one id. */
  function libraryIdOf(current: Draft): string | null {
    const copyOf = (id: string) => readInstalledExtensions().find(item => item.id === id)?.doc
    const id = current.libraryId
    // A press that added the course but could not note it in the draft is not a second course.
    if (!id) return JSON.stringify(copyOf(current.course!.id)) === JSON.stringify(current.course) ? current.course!.id : null
    const copy = copyOf(id)
    const shared = store.list().some(item => item.id !== current.id && item.libraryId === id)
    return copy && shared && !sharesLesson(copy, current.course!) ? null : id
  }

  function addToLibrary(current: Draft) {
    if (!current.course) return
    const libraryId = libraryIdOf(current)
    // Same id both times: a second press replaces the Library copy with this version.
    const updating = Boolean(current.libraryId) && libraryId !== null
    const course = { ...current.course, id: libraryId ?? newCourseId(current.course.id) }
    const cover = resolveSharedCourseCoverStyle(course.id)
    const saved = installSiteExtension({
      id: course.id,
      kind: 'course',
      name: course.name,
      subject: course.subject ?? null,
      author: course.author?.trim() || 'You',
      quietLine: course.description?.trim() || 'A course you made.',
      cover: { ...cover, description: 'Cover for a course you made' },
      lessons: course.lessons.map(lesson => ({
        id: lesson.id,
        name: lesson.name,
        pages: lesson.pages.map(page => ({ id: page.id, kind: page.kind, ...(page.task ? { task: page.task } : {}), input: page.input })),
      })),
      doc: course,
      source: 'device',
    })
    if (!saved.ok) {
      const say = 'This device is full, so it could not be added to your Library. Free some space and try again.'
      logWarn('create', 'create.library_failed', say, { id: current.id })
      setLibraryProblem(say)
      return
    }
    markHasHadCourse()
    // Saved to the person's account too when they are signed in; this never holds up the screen.
    void saveCourseOnServer(saved.record)
    if (updating) {
      logInfo('create', 'create.library_updated', `Updated ${course.name} in the Library.`, { id: saved.record.id })
      notify(`${course.name} is up to date in your Library.`, { tone: 'success', source: 'create' })
      setLibraryProblem(null)
      return
    }
    const next = { ...current, course, libraryId: saved.record.id }
    const stored = store.save(next)
    if (!stored.ok) {
      logWarn('create', 'create.storage_full', stored.say, { id: current.id })
      setLibraryProblem(stored.say)
      return
    }
    logInfo('create', 'create.added_to_library', `Added ${course.name} to the Library.`, { id: saved.record.id })
    notify(`${course.name} is in your Library.`, { tone: 'success', source: 'create' })
    setLibraryProblem(null)
  }

  const tab = screen.kind === 'home' || screen.kind === 'courses' ? 'courses' : screen.kind === 'ai' || screen.kind === 'connect' ? screen.kind : null
  return (
    <div className="sx-create" data-testid="create-app" data-screen={screen.kind} data-space={(tab && makes) || undefined}>
      <LayoutGroup id="create">
        {tab && (makes ? (
          <Suspense fallback={<div className="sx-create-screen"><LoadingBlock height={200} label="Opening Create" /></div>}>
            <CreateSpace tab={tab} ai={connecting} courseId={courseId} publish={Boolean(publishId)} onNavigate={onNavigate} />
          </Suspense>
        ) : tab === 'courses' && makes === null ? (
          <Finding />
        ) : (
          <FirstTime connecting={tab !== 'courses'} ai={connecting} onNavigate={onNavigate}>
            {/* Courses made on this device by the old copy-and-paste way, until Your Courses takes them in (Step 4). */}
            <YourCoursesScreen drafts={drafts} store={store} onNavigate={onNavigate} />
          </FirstTime>
        ))}
        {screen.kind === 'course' && draft?.course && (
          <>
            {libraryProblem && <p className="sx-create-say" role="alert">{libraryProblem}</p>}
            <Suspense fallback={<LoadingBlock height={200} label="Opening your course" />}><CourseFlow
              draft={draft}
              onChange={next => {
                const saved = store.save(next)
                if (!saved.ok) setLibraryProblem(saved.say)
              }}
              onAddToLibrary={() => addToLibrary(draft)}
            /></Suspense>
          </>
        )}
        {screen.kind === 'course' && !draft && (
          <Missing onNavigate={onNavigate} />
        )}
        {screen.kind === 'course' && draft && !draft.course && (
          <Missing
            onNavigate={onNavigate}
            say="This draft has no pages yet."
            action="Back to Create"
            path="/create"
          />
        )}
        {screen.kind === 'missing' && <Missing onNavigate={onNavigate} />}
      </LayoutGroup>
    </div>
  )
}

/** The page's own shape while nobody knows yet which of its two pages it is. Not marked busy: the opening cover waits for that. */
function Finding() {
  return (
    <div className="sx-make sx-make-finding" role="status" aria-label="Opening Create" data-testid="create-finding">
      <i /><i /><i /><i />
    </div>
  )
}

function Missing({
  onNavigate,
  say = "That course isn't on this device.",
  action = 'Start a New One',
  path = '/create',
}: {
  onNavigate: (path: string) => void
  say?: string
  action?: string
  path?: string
}) {
  useEffect(() => {
    logWarn('create', 'create.draft_missing', say, {})
  }, [say])
  return (
    <div className="sx-create-screen" data-testid="create-missing">
      <h1 className="sx-create-title">{say}</h1>
      <button type="button" className="sx-create-key" onClick={() => onNavigate(path)}>
        {action}
      </button>
    </div>
  )
}
