// Syntax Create once an AI is connected (plan/blueprints/create-connected.md).
// Thin coordinator: holds the course list, and delegates each view to its focused module.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CourseDoc } from '@syntax-platform/course'
import { refreshConnections, useAi } from '../../ai/aiStore'
import type { Result } from '../../ai/types'
import { countOf } from '../../courseRow/SelectBar'
import { notify } from '../../notice/notify'
import { PageWait } from '../../ui/loading'
import { StepSwap } from '../../ui/motion/StepSwap'
import { StateBlock } from '../../ui/state'
import { CapsuleControl } from '../../ui/tabs'
import type { NavigateOptions } from '../../shell/place'
import type { ConnectAi } from '../createPlace'
import {
  ensureCourseOpenable,
  lastMadeCourses,
  listMadeCourses,
  readDevAiOverride,
  readMadeCourseById,
  readMadeCourseDoc,
  removeMadeCourse,
  subscribeMadeCourses,
  type MadeCourse,
} from './createClient'
import { ConnectTab } from './ConnectTab'
import { CourseDetailView } from './CourseDetailView'
import { YourAiTab } from './YourAiTab'
import { CoursesTools, StatusLine, YourCoursesTab } from './YourCoursesTab'
import './createSpace.css'

export type SpaceTab = 'courses' | 'ai' | 'connect'

const TABS: { value: SpaceTab; label: string; path: string }[] = [
  { value: 'courses', label: 'Your Courses', path: '/create' },
  { value: 'ai', label: 'Your AI', path: '/create/ai' },
  { value: 'connect', label: 'Connect', path: '/create/connect' },
]

/** Which tab and which course is open are in the address. */
export function CreateSpace({
  tab,
  ai,
  courseId: selectedId,
  publish: openPublish,
  onNavigate: navigate,
}: {
  tab: SpaceTab
  /** Whose steps the Connect tab shows. */
  ai: ConnectAi | null
  courseId: string | null
  /** Open the Publish question as soon as the course is there. */
  publish: boolean
  onNavigate: (path: string, options?: NavigateOptions) => void
}) {
  const aiState = useAi()
  const devOverride = readDevAiOverride()

  const [courses, setCourses] = useState<MadeCourse[]>(() => lastMadeCourses() ?? [])
  const [coursesLoading, setCoursesLoading] = useState(() => lastMadeCourses() === null)
  const [coursesError, setCoursesError] = useState<string | null>(null)
  const [directCourse, setDirectCourse] = useState<MadeCourse | null>(null)
  const [directLoading, setDirectLoading] = useState(Boolean(selectedId))
  const [directError, setDirectError] = useState<string | null>(null)
  const [selectedDoc, setSelectedDoc] = useState<CourseDoc | null>(null)
  const [docProblem, setDocProblem] = useState<string | null>(null)
  const [docTry, setDocTry] = useState(0)

  const loadCourses = useCallback(async () => {
    const reply = await listMadeCourses()
    setCoursesLoading(false)
    if (reply.ok) {
      // The same list again is nothing new, so nothing is drawn again for it.
      setCourses(was => (JSON.stringify(was) === JSON.stringify(reply.value) ? was : reply.value))
      setCoursesError(null)
    } else {
      setCoursesError(reply.say)
    }
  }, [])

  useEffect(() => {
    void loadCourses()
    return subscribeMadeCourses(() => void loadCourses())
  }, [loadCourses])

  const selectedFromList = useMemo(
    () => (selectedId ? courses.find(item => item.id === selectedId) ?? null : null),
    [courses, selectedId],
  )
  const selectedCourse = selectedFromList ?? (directCourse && directCourse.id === selectedId ? directCourse : null)
  const selectedCourseRef = useRef<MadeCourse | null>(null)
  selectedCourseRef.current = selectedCourse
  const loadedDocKeyRef = useRef<string | null>(null)

  // Deep link to a course not yet in the local list: wait for the initial list, then fetch directly.
  useEffect(() => {
    if (!selectedId || selectedFromList) {
      setDirectLoading(false)
      setDirectError(null)
      return
    }
    if (coursesLoading) {
      setDirectLoading(true)
      return
    }
    let cancelled = false
    setDirectLoading(true)
    setDirectError(null)
    void readMadeCourseById(selectedId).then(reply => {
      if (cancelled) return
      setDirectLoading(false)
      if (reply.ok) {
        setDirectCourse(reply.value)
        if (reply.value.doc) {
          loadedDocKeyRef.current = `${reply.value.id}:${reply.value.version ?? ''}`
          setSelectedDoc(reply.value.doc)
        }
      } else {
        setDirectCourse(null)
        setDirectError(reply.say)
      }
    })
    return () => {
      cancelled = true
    }
  }, [selectedId, selectedFromList, coursesLoading])

  const selectedCourseId = selectedCourse?.id ?? null
  const selectedCourseVersion = selectedCourse?.version

  useEffect(() => {
    const course = selectedCourseRef.current
    if (!selectedCourseId || !course) {
      loadedDocKeyRef.current = null
      setSelectedDoc(null)
      return
    }
    const key = `${selectedCourseId}:${selectedCourseVersion ?? ''}`
    if (course.doc) {
      loadedDocKeyRef.current = key
      setSelectedDoc(course.doc)
      return
    }
    if (loadedDocKeyRef.current === key) return
    setSelectedDoc(null)
    setDocProblem(null)
    let cancelled = false
    void readMadeCourseDoc(course).then(reply => {
      if (cancelled) return
      if (reply.ok) {
        loadedDocKeyRef.current = key
        setSelectedDoc(reply.value)
      } else setDocProblem(reply.say)
    })
    return () => {
      cancelled = true
    }
  }, [selectedCourseId, selectedCourseVersion, docTry])

  const connectedList = aiState.connections.status === 'ready' ? aiState.connections.list : []
  const isNetworkOffline =
    (aiState.connections.status === 'problem' && aiState.connections.why === 'offline') ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  const isOffline = isNetworkOffline || (!devOverride && !aiState.activity.live)
  const isConnecting = Boolean(devOverride?.connecting) || aiState.connections.status === 'loading'
  const isDisconnected = Boolean(devOverride?.disconnected) || (aiState.connections.status === 'ready' && connectedList.length === 0)

  const [[was, now], setTurn] = useState<[SpaceTab, SpaceTab]>([tab, tab])
  if (now !== tab) setTurn([now, tab])
  const rankOf = (value: SpaceTab) => TABS.findIndex(item => item.value === value)
  const direction = rankOf(tab) >= rankOf(was) ? 1 : -1

  const pickTab = (next: SpaceTab) => {
    navigate(TABS.find(item => item.value === next)!.path)
  }

  const [query, setQuery] = useState('')
  const openCourse = useCallback((course: MadeCourse) => navigate(`/create?course=${encodeURIComponent(course.id)}`), [navigate])
  const playCourse = async (course: MadeCourse) => {
    const ready = await ensureCourseOpenable(course)
    if (ready.ok) navigate(`/course/${encodeURIComponent(ready.value)}`)
    else notify(ready.say, { tone: 'error', source: 'create' })
  }

  const deleteCourses = async (gone: readonly MadeCourse[]) => {
    const undos: (() => Promise<Result<null>>)[] = []
    const kept: MadeCourse[] = []
    let why = ''
    for (const course of gone) {
      const reply = await removeMadeCourse(course)
      if (reply.ok) undos.push(reply.value.undo)
      else {
        kept.push(course)
        why = reply.say
      }
    }
    if (undos.length === 0) {
      notify(why, { tone: 'error', source: 'create' })
      return
    }
    if (selectedId) navigate('/create', { replace: true })
    void loadCourses()
    const who = gone.length === 1 ? gone[0]!.name : countOf(undos.length)
    notify(kept.length > 0 ? `${who} deleted. ${countOf(kept.length)} could not be: ${why}` : `${who} deleted.`, {
      source: 'create',
      long: true,
      action: {
        label: 'Undo',
        onPress: () => void (async () => {
          // The last one first, so each finds things as it left them.
          let failed = ''
          for (const undo of undos.reverse()) {
            const reply = await undo()
            if (!reply.ok) failed = reply.say
          }
          if (failed) notify(failed, { tone: 'error', source: 'create' })
          void loadCourses()
        })(),
      },
    })
  }
  const addToLibrary = async (chosen: readonly MadeCourse[]) => {
    let added = 0
    let why = ''
    for (const course of chosen) {
      const reply = await ensureCourseOpenable(course)
      if (reply.ok) added += 1
      else why = reply.say
    }
    if (why) notify(why, { tone: 'error', source: 'create' })
    else notify(chosen.length === 1 ? `${chosen[0]!.name} is in your Library.` : `${countOf(added)} are in your Library.`, { tone: 'success', source: 'create', action: { label: 'Open Library', onPress: () => navigate('/library') } })
  }

  const tabsControl = (
    <CapsuleControl
      className="sx-space-tabs"
      choices={TABS}
      value={tab}
      onChange={pickTab}
      ariaLabel="Syntax Create"
      testId="create-space-tabs"
    />
  )

  return (
    <div
      className="sx-space-shell"
      data-testid="create-space-body"
      data-state={
        isOffline
          ? 'offline'
          : isConnecting
            ? 'connecting'
            : isDisconnected
              ? 'disconnected'
              : courses.length > 0
                ? 'connected-quiet'
                : coursesLoading
                  ? 'loading'
                  : 'connected-empty'
      }
    >
      <StepSwap stepKey={selectedCourse?.id ?? 'tabs'} direction={selectedCourse ? 1 : -1}>
        {!selectedCourse && (
          <header className="sx-space-bar">
            <div className="sx-space-bar-mid">{tabsControl}</div>
            <div className="sx-space-bar-left">{tab === 'courses' && <StatusLine connected={connectedList} isOffline={isOffline} />}</div>
            <div className="sx-space-bar-right">
              {tab === 'courses' && !selectedId && <CoursesTools courses={courses} connected={connectedList} onConnect={aiState.connections.status === 'ready' && connectedList.length === 0 && !isOffline ? () => pickTab('connect') : undefined} />}
            </div>
          </header>
        )}

        <StepSwap stepKey={tab} direction={direction}>
          <div className="sx-space-page">
            {tab === 'courses' && !selectedCourse && selectedId && directLoading && (
              <PageWait label="Loading the Course" />
            )}

            {tab === 'courses' && !selectedCourse && selectedId && !directLoading && directError && (
              <div className="sx-space-center" data-testid="space-course-missing">
                <StateBlock
                  title="Course Could Not Be Opened"
                  description={directError}
                  primaryAction={{
                    label: 'Your Courses',
                    onClick: () => {
                      setDirectError(null)
                      navigate('/create', { replace: true })
                    },
                  }}
                />
              </div>
            )}

            {tab === 'courses' && !selectedCourse && !selectedId && (
              <YourCoursesTab
                courses={courses}
                query={query}
                onQuery={setQuery}
                loading={coursesLoading}
                error={coursesError}
                connected={connectedList}
                isConnecting={isConnecting}
                isOffline={isOffline}
                onOpen={openCourse}
                onGoConnect={() => pickTab('connect')}
                onRetry={() => {
                  void refreshConnections()
                  void loadCourses()
                }}
                onDelete={gone => void deleteCourses(gone)}
                onAddToLibrary={chosen => void addToLibrary(chosen)}
              />
            )}

            {tab === 'courses' && selectedCourse && (
              <CourseDetailView
                course={selectedCourse}
                doc={selectedDoc}
                problem={docProblem}
                onTryAgain={() => setDocTry(n => n + 1)}
                startPublishOpen={openPublish}
                onBack={() => navigate('/create')}
                onOpen={() => void playCourse(selectedCourse)}
                onEditWords={() => navigate(`/create/edit/${encodeURIComponent(selectedCourse.id)}`)}
                onUpdated={next => {
                  setCourses(all => all.map(item => (item.id === next.id ? next : item)))
                  if (directCourse?.id === next.id) setDirectCourse(next)
                }}
                onRemove={() => void deleteCourses([selectedCourse])}
                onViewProfile={navigate}
              />
            )}

            {tab === 'ai' && (
              <YourAiTab
                connections={connectedList}
                isConnecting={isConnecting}
                isOffline={isNetworkOffline}
                onConnect={() => pickTab('connect')}
                onRetry={() => void refreshConnections()}
              />
            )}

            {tab === 'connect' && <ConnectTab ai={ai} onNavigate={navigate} />}
          </div>
        </StepSwap>
      </StepSwap>
    </div>
  )
}
