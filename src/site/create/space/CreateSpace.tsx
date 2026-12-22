// Syntax Create once an AI is connected (plan/blueprints/create-connected.md).
// Thin coordinator: holds the course list, and delegates each view to its focused module.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { Undo2 } from 'lucide-react'
import type { CourseDoc } from '@syntax-platform/course'
import { refreshConnections, useAi } from '../../ai/aiStore'
import { notify } from '../../notice/notify'
import { Button } from '../../ui/action'
import { LoadingBlock } from '../../ui/loading'
import { StateBlock } from '../../ui/state'
import { CapsuleControl } from '../../ui/tabs'
import { usePrefersReducedMotion } from '../../ui/useMedia'
import type { NavigateOptions } from '../../shell/place'
import { keepArrivalRoute } from '../../welcome/returnPath'
import type { ConnectAi } from '../createPlace'
import { CreateMoreButton } from '../CreateMoreButton'
import {
  ensureCourseOpenable,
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
import { YourCoursesTab } from './YourCoursesTab'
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
  const reduced = usePrefersReducedMotion()
  const aiState = useAi()
  const devOverride = readDevAiOverride()

  const [fromIdx, setFromIdx] = useState(0)
  const [courses, setCourses] = useState<MadeCourse[]>([])
  const [coursesLoading, setCoursesLoading] = useState(true)
  const [coursesError, setCoursesError] = useState<string | null>(null)
  const [directCourse, setDirectCourse] = useState<MadeCourse | null>(null)
  const [directLoading, setDirectLoading] = useState(Boolean(selectedId))
  const [directError, setDirectError] = useState<string | null>(null)
  const [selectedDoc, setSelectedDoc] = useState<CourseDoc | null>(null)
  const [removedUndo, setRemovedUndo] = useState<{ name: string; undo: () => Promise<unknown> } | null>(null)

  const loadCourses = useCallback(async () => {
    const reply = await listMadeCourses()
    setCoursesLoading(false)
    if (reply.ok) {
      setCourses(reply.value)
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
  const leaveCourse = () => {
    navigate('/create')
  }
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
    let cancelled = false
    void readMadeCourseDoc(course).then(reply => {
      if (cancelled) return
      if (reply.ok) {
        loadedDocKeyRef.current = key
        setSelectedDoc(reply.value)
      }
    })
    return () => {
      cancelled = true
    }
  }, [selectedCourseId, selectedCourseVersion])

  const connectedList = aiState.connections.status === 'ready' ? aiState.connections.list : []
  const isNetworkOffline =
    (aiState.connections.status === 'problem' && aiState.connections.why === 'offline') ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  const isOffline = isNetworkOffline || (!devOverride && !aiState.activity.live)
  const isSignedOut = aiState.connections.status === 'problem' && aiState.connections.why === 'signed-out'
  const isConnecting = Boolean(devOverride?.connecting) || aiState.connections.status === 'loading'
  const isDisconnected = Boolean(devOverride?.disconnected) || (aiState.connections.status === 'ready' && connectedList.length === 0)

  const atIdx = TABS.findIndex(item => item.value === tab)
  const ahead = atIdx >= fromIdx

  const pickTab = (next: SpaceTab) => {
    setFromIdx(atIdx)
    navigate(TABS.find(item => item.value === next)!.path)
  }

  const openCourseById = (id: string, openPublish = false) => {
    navigate(`/create?${openPublish ? 'publish' : 'course'}=${encodeURIComponent(id)}`)
  }

  const handleOpenInSyntax = async (course: MadeCourse) => {
    const ready = await ensureCourseOpenable(course)
    if (!ready.ok) {
      notify(ready.say, { tone: 'error', source: 'create' })
      return
    }
    navigate(`/course/${encodeURIComponent(ready.value)}`)
  }

  const handleRemove = async (course: MadeCourse) => {
    const reply = await removeMadeCourse(course)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    navigate('/create', { replace: true })
    setRemovedUndo({ name: course.name, undo: reply.value.undo })
    void loadCourses()
  }

  const signIn = () => {
    keepArrivalRoute(window.location.pathname + window.location.search)
    navigate('/')
  }

  const slide = reduced
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, x: ahead ? 20 : -20 },
        animate: { opacity: 1, x: 0, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const } },
        exit: { opacity: 0, x: ahead ? -20 : 20, pointerEvents: 'none' as const, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] as const } },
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
        isSignedOut
          ? 'signed-out'
          : isOffline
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
      {!selectedCourse && (
        <header className="sx-space-bar">
          <span className="sx-space-brand">Syntax Create</span>
          <div className="sx-space-bar-mid">{tabsControl}</div>
          <div className="sx-space-bar-right">{tab === 'connect' && <CreateMoreButton />}</div>
        </header>
      )}

      <div className="sx-space-body">
        {removedUndo && (
          <div className="sx-space-undo-bar" role="status" data-testid="create-remove-undo">
            <span>Removed "{removedUndo.name}".</span>
            <Button
              size="compact"
              variant="outline"
              data-testid="create-undo-remove-btn"
              onClick={async () => {
                await removedUndo.undo()
                setRemovedUndo(null)
                void loadCourses()
              }}
            >
              <Undo2 size={14} strokeWidth={2} aria-hidden="true" />
              Undo
            </Button>
          </div>
        )}

        <div className="sx-space-stage">
          <AnimatePresence initial={false}>
            <m.div
              key={selectedCourse ? `course-${selectedCourse.id}` : tab}
              className="sx-space-page sx-space-layer"
              {...slide}
            >
            {tab === 'courses' && !selectedCourse && selectedId && directLoading && (
              <LoadingBlock height={180} label="Opening course" />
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
                loading={coursesLoading}
                error={coursesError}
                connected={connectedList}
                isConnecting={isConnecting}
                isOffline={isOffline}
                isSignedOut={isSignedOut}
                onOpenCourse={id => openCourseById(id, false)}
                onPlayCourse={course => void handleOpenInSyntax(course)}
                onEditCourse={course => navigate(`/create/edit/${encodeURIComponent(course.id)}`)}
                onPublishCourse={course => openCourseById(course.id, true)}
                onGoConnect={() => pickTab('connect')}
                onRetry={() => {
                  void refreshConnections()
                  void loadCourses()
                }}
                onSignIn={signIn}
              />
            )}

            {tab === 'courses' && selectedCourse && (
              <CourseDetailView
                course={selectedCourse}
                doc={selectedDoc}
                startPublishOpen={openPublish}
                onBack={leaveCourse}
                onOpen={() => void handleOpenInSyntax(selectedCourse)}
                onEditWords={() => {
                  // The workspace is a page of its own (create/workspace, DECISIONS N169).
                  navigate(`/create/edit/${encodeURIComponent(selectedCourse.id)}`)
                }}
                onUpdated={next => {
                  setCourses(all => all.map(item => (item.id === next.id ? next : item)))
                  if (directCourse?.id === next.id) setDirectCourse(next)
                }}
                onRemove={() => void handleRemove(selectedCourse)}
                onViewProfile={navigate}
              />
            )}

            {tab === 'ai' && (
              <YourAiTab
                connections={connectedList}
                isConnecting={isConnecting}
                isOffline={isNetworkOffline}
                isSignedOut={isSignedOut}
                onConnect={() => pickTab('connect')}
                onRetry={() => void refreshConnections()}
                onSignIn={signIn}
              />
            )}

            {tab === 'connect' && <ConnectTab ai={ai} onNavigate={navigate} />}
            </m.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
