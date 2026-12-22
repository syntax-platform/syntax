import type { NavigateOptions } from '../shell/place'
import { saveCourseOnServer } from '../courses/serverCourses'
import { useEffect, useMemo, useState } from 'react'
import { LayoutGroup } from 'framer-motion'
import { useLocation, useSearch } from 'wouter'
import { newCourseId, sharesLesson } from '../courses/courseIds'
import { installSiteExtension, readInstalledExtensions } from '../courses/deviceStore'
import { resolveSharedCourseCoverStyle } from '../components/courseColors'
import { logInfo, logWarn } from '../core/log'
import { notify } from '../notice/notify'
import { Sema, SEMA_ON } from '../semaSwitch'
import { markHasHadCourse } from '../welcome/hadCourse'
import type { Draft, DraftStore } from './contract'
import { draftStore as defaultStore } from './drafts'
import { CourseFlow } from './flow'
import { useAi } from '../ai/aiStore'
import { openCreateAfterMove } from './createSheetState'
import { YourCoursesScreen } from './YourCoursesScreen'
import { readDevCreatePreset } from './space/createClient'
import { CreateSpaceBody } from './space/CreateSpace'
import { usePhone, usePrefersReducedMotion } from '../ui/useMedia'
import { LoadingBlock } from '../ui/loading'
import './create.css'

export interface CreateAppProps {
  onNavigate: (path: string, options?: NavigateOptions) => void
  showSema?: boolean
  store?: DraftStore
}

type CreateScreen =
  | { kind: 'new' }
  | { kind: 'courses' }
  | { kind: 'course'; id: string }
  | { kind: 'missing' }

export function parseCreateLocation(path: string): CreateScreen {
  const clean = (path.split('?')[0] || '/').replace(/\/+$/, '') || '/'
  if (clean === '/create') return { kind: 'new' }
  if (clean === '/create/courses') return { kind: 'courses' }
  const course = clean.match(/^\/create\/course\/([^/]+)$/)
  if (course?.[1]) return { kind: 'course', id: safeDecode(course[1]) }
  return { kind: 'missing' }
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function CreateApp({
  onNavigate,
  showSema = SEMA_ON,
  store = defaultStore,
}: CreateAppProps) {
  const [location] = useLocation()
  const search = useSearch()
  const { connections } = useAi()
  const reduced = usePrefersReducedMotion()
  const phone = usePhone()
  const [version, setVersion] = useState(0)
  const [libraryProblem, setLibraryProblem] = useState<string | null>(null)
  const screen = parseCreateLocation(location)
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const publishId = params.get('publish')?.trim() || null
  const courseId = publishId || params.get('course')?.trim() || null
  const preset = readDevCreatePreset()
  const waitingForConnections = !courseId && (preset === null || preset === 'none') && connections.status === 'loading'
  const showConnectedSpace =
    Boolean(courseId) ||
    (connections.status === 'ready' && connections.list.length > 0) ||
    (preset !== null && preset !== 'none')

  useEffect(() => store.subscribe(() => setVersion(value => value + 1)), [store])

  const drafts = useMemo(() => store.list(), [store, version])

  // With no AI connected, Create is its pop-up over Home: there is no Create page to show. Old links land there.
  // Wait for connections to settle first so reloading /create while signed in never kicks the user back to Home.
  const toPopup = !waitingForConnections && !showConnectedSpace && (screen.kind === 'new' || (screen.kind === 'courses' && drafts.length === 0))
  useEffect(() => {
    if (!toPopup) return
    logInfo('create', 'create.page_to_popup', 'Opened the Create pop-up from an old Create link.')
    openCreateAfterMove('address', 'make', '/')
    onNavigate('/', { quiet: true })
  }, [toPopup, onNavigate])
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

  return (
    <div className="sx-create" data-testid="create-app" data-screen={screen.kind} data-space={((screen.kind === 'new' || screen.kind === 'courses') && showConnectedSpace) || undefined}>
      {showSema && screen.kind !== 'course' && (
        <div className="sx-create-sema">
          <Sema
            state="idle"
            size={phone ? 64 : 104}
            followCursor={false}
            interactive={false}
            animationPaused={reduced}
            decorative
          />
        </div>
      )}
      <LayoutGroup id="create">
        {(screen.kind === 'new' || screen.kind === 'courses') &&
          (waitingForConnections ? (
            <div className="sx-create-screen">
              <LoadingBlock height={200} label="Opening Syntax Create" />
            </div>
          ) : showConnectedSpace ? (
            <CreateSpaceBody
              phone={phone}
              embedded
              initialCourseId={courseId}
              autoOpenPublish={Boolean(publishId)}
            />
          ) : (
            // Courses made on this device by the old copy-and-paste way, until Your Courses takes them in (Step 4).
            screen.kind === 'courses' && (
              <div className="sx-create-screen">
                <YourCoursesScreen drafts={drafts} store={store} onNavigate={onNavigate} />
              </div>
            )
          ))}
        {screen.kind === 'course' && draft?.course && (
          <>
            {libraryProblem && <p className="sx-create-say" role="alert">{libraryProblem}</p>}
            <CourseFlow
              draft={draft}
              onChange={next => {
                const saved = store.save(next)
                if (!saved.ok) setLibraryProblem(saved.say)
              }}
              onAddToLibrary={() => addToLibrary(draft)}
            />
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
