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
import type { Draft, DraftStore, MessageWriter } from './contract'
import { draftStore as defaultStore } from './drafts'
import { messageWriter as defaultWriter } from './message'
import { CourseFlow } from './flow'
import { ConnectPanel } from './connect/ConnectPanel'
import { ConnectedAiPlace } from './ConnectedAiPlace'
import { WaitingScreen } from './WaitingScreen'
import { YourCoursesScreen } from './YourCoursesScreen'
import { copyText } from '../core/copyText'
import { writeHandoff } from './handoff'
import { usePhone, usePrefersReducedMotion } from '../ui/useMedia'
import './create.css'

export interface CreateAppProps {
  onNavigate: (path: string) => void
  showSema?: boolean
  writer?: MessageWriter
  store?: DraftStore
}

type CreateScreen =
  | { kind: 'new' }
  | { kind: 'courses' }
  | { kind: 'waiting'; id: string }
  | { kind: 'course'; id: string }
  | { kind: 'missing' }

export function parseCreateLocation(path: string): CreateScreen {
  const clean = (path.split('?')[0] || '/').replace(/\/+$/, '') || '/'
  if (clean === '/create') return { kind: 'new' }
  if (clean === '/create/courses') return { kind: 'courses' }
  const waiting = clean.match(/^\/create\/waiting\/([^/]+)$/)
  if (waiting?.[1]) return { kind: 'waiting', id: safeDecode(waiting[1]) }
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
  writer = defaultWriter,
  store = defaultStore,
}: CreateAppProps) {
  const [location] = useLocation()
  const search = useSearch()
  const reduced = usePrefersReducedMotion()
  const phone = usePhone()
  const [version, setVersion] = useState(0)
  const [perk, setPerk] = useState(false)
  const [libraryProblem, setLibraryProblem] = useState<string | null>(null)
  const topic = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('topic') ?? ''
  const screen = parseCreateLocation(location)

  useEffect(() => store.subscribe(() => setVersion(value => value + 1)), [store])

  const drafts = useMemo(() => store.list(), [store, version])
  const draft =
    screen.kind === 'waiting' || screen.kind === 'course' ? store.get(screen.id) : undefined

  useEffect(() => {
    if (!perk) return
    const timer = window.setTimeout(() => setPerk(false), 2800)
    return () => window.clearTimeout(timer)
  }, [perk])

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

  function askForChanges(current: Draft, only?: 'left') {
    if (!current.course) return
    const message = only === 'left' && current.fixMessage ? current.fixMessage : writer.change(current.course, current.marks)
    const popup = window.open(aiHref(current.ai), '_blank')
    if (popup) popup.opener = null
    void copyText(message, 'create').then(copied => {
      const didCopy = copied === 'copied'
      if (!didCopy || !popup) {
        writeHandoff({ draftId: current.id, copied: didCopy, blocked: !popup, message })
      }
      onNavigate(`/create/waiting/${encodeURIComponent(current.id)}`)
    })
  }

  return (
    <div className="sx-create" data-testid="create-app" data-screen={screen.kind}>
      {showSema && screen.kind !== 'course' && (
        <div className="sx-create-sema">
          <Sema
            state={perk ? 'celebrate' : 'idle'}
            size={phone ? 64 : 104}
            followCursor={false}
            interactive={false}
            animationPaused={reduced}
            decorative
          />
        </div>
      )}
      <LayoutGroup id="create">
        {(screen.kind === 'new' || screen.kind === 'courses') && (
          <div className="sx-create-screen">
            <ConnectPanel topic={topic} heading />
            <ConnectedAiPlace />
            <YourCoursesScreen drafts={drafts} store={store} onNavigate={onNavigate} />
          </div>
        )}
        {screen.kind === 'waiting' && draft && (
          <WaitingScreen
            draft={draft}
            writer={writer}
            store={store}
            onNavigate={onNavigate}
            onLanded={() => setPerk(true)}
          />
        )}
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
              onAskForChanges={() => askForChanges(draft)}
              onAskForLeft={() => askForChanges(draft, 'left')}
            />
          </>
        )}
        {(screen.kind === 'waiting' || screen.kind === 'course') && !draft && (
          <Missing onNavigate={onNavigate} />
        )}
        {screen.kind === 'course' && draft && !draft.course && (
          <Missing
            onNavigate={onNavigate}
            say="The answer is not here yet."
            action="Back to Waiting"
            path={`/create/waiting/${encodeURIComponent(draft.id)}`}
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

function aiHref(ai: Draft['ai']): string {
  if (ai === 'gemini') return 'https://gemini.google.com/app'
  if (ai === 'claude') return 'https://claude.ai/new'
  return 'https://chatgpt.com/'
}
