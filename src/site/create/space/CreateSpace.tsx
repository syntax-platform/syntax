// Syntax Create once an AI is connected (plan/blueprints/create-connected.md).
// Thin shell + coordinator: renders the overlay layer on a desk or swipe-down Sheet on a phone,
// holds course list / deep-link state, and delegates each view to its focused module.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { useLocation } from 'wouter'
import { ArrowLeft, Undo2 } from 'lucide-react'
import type { CourseDoc } from '@syntax-platform/course'
import { refreshConnections, useAi } from '../../ai/aiStore'
import { notify } from '../../notice/notify'
import { Button } from '../../ui/action'
import { LoadingBlock } from '../../ui/loading'
import { Sheet } from '../../ui/sheet'
import { StateBlock } from '../../ui/state'
import { CapsuleControl } from '../../ui/tabs'
import { usePhone, usePrefersReducedMotion } from '../../ui/useMedia'
import { closeCreate, type CreateSheetRequest } from '../createSheetState'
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
import { CreateEdit } from './CreateEdit'
import { YourAiTab } from './YourAiTab'
import { YourCoursesTab } from './YourCoursesTab'
import './createSpace.css'

export type SpaceTab = 'courses' | 'ai' | 'connect'

const TABS: { value: SpaceTab; label: string }[] = [
  { value: 'courses', label: 'Your Courses' },
  { value: 'ai', label: 'Your AI' },
  { value: 'connect', label: 'Connect' },
]

export function CreateSpace({ request }: { request: CreateSheetRequest | null }) {
  const phone = usePhone()
  const reduced = usePrefersReducedMotion()
  const open = request !== null
  const backRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const initialTab: SpaceTab =
    request?.start === 'connected' ? 'ai' : request?.start === 'connect' ? 'connect' : 'courses'

  useEffect(() => {
    if (phone) return
    if (open) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      requestAnimationFrame(() => backRef.current?.focus({ preventScroll: true }))
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return
        if (document.querySelector('.sx-dialog, .sx-sheet-content')) return
        closeCreate()
      }
      window.addEventListener('keydown', onKey)
      return () => window.removeEventListener('keydown', onKey)
    }
    returnFocus.current?.focus()
    returnFocus.current = null
  }, [open, phone])

  if (phone) {
    return (
      <Sheet
        open={open}
        onClose={closeCreate}
        title="Syntax Create"
        description="Your courses and connected AI"
        testId="create-space"
      >
        {open && <CreateSpaceBody phone initialTab={initialTab} onClose={closeCreate} />}
      </Sheet>
    )
  }

  return (
    <AnimatePresence>
      {open && (
        <m.section
          key="create-space"
          className="sx-space-layer"
          aria-label="Syntax Create"
          data-testid="create-space"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <CreateSpaceBody phone={false} initialTab={initialTab} backRef={backRef} onClose={closeCreate} />
        </m.section>
      )}
    </AnimatePresence>
  )
}

export function CreateSpaceBody({
  phone,
  initialTab = 'courses',
  embedded = false,
  initialCourseId = null,
  autoOpenPublish = false,
  backRef,
  onClose,
}: {
  phone: boolean
  initialTab?: SpaceTab
  /** True when rendered directly inside the /create page rather than the overlay layer. */
  embedded?: boolean
  /** Deep-link course id (from #/create?course=<id> or #/create?publish=<id>). */
  initialCourseId?: string | null
  /** Open the Publish dialog immediately once the deep-linked course loads. */
  autoOpenPublish?: boolean
  backRef?: React.RefObject<HTMLButtonElement | null>
  onClose?: () => void
}) {
  const [, navigate] = useLocation()
  const reduced = usePrefersReducedMotion()
  const aiState = useAi()
  const devOverride = readDevAiOverride()

  const [tab, setTab] = useState<SpaceTab>(initialTab)
  const [fromIdx, setFromIdx] = useState(0)
  const [courses, setCourses] = useState<MadeCourse[]>([])
  const [coursesLoading, setCoursesLoading] = useState(true)
  const [coursesError, setCoursesError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(initialCourseId)
  const [directCourse, setDirectCourse] = useState<MadeCourse | null>(null)
  const [directLoading, setDirectLoading] = useState(Boolean(initialCourseId))
  const [directError, setDirectError] = useState<string | null>(null)
  const [selectedDoc, setSelectedDoc] = useState<CourseDoc | null>(null)
  const [editingStart, setEditingStart] = useState<string | null>(null)
  const [removedUndo, setRemovedUndo] = useState<{ name: string; undo: () => Promise<unknown> } | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)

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

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    if (!initialCourseId) return
    setTab('courses')
    setSelectedId(initialCourseId)
    setEditingStart(null)
  }, [initialCourseId])

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0
  }, [tab, selectedId, editingStart])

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
  const workingJob = aiState.activity.jobs.find(job => job.state === 'working') ?? null
  const stoppedJob = !workingJob ? aiState.activity.jobs.find(job => job.state === 'stopped') ?? null : null
  const isOffline =
    (aiState.connections.status === 'problem' && aiState.connections.why === 'offline') ||
    (!devOverride && !aiState.activity.live)
  const isSignedOut = aiState.connections.status === 'problem' && aiState.connections.why === 'signed-out'
  const isConnecting = Boolean(devOverride?.connecting) || aiState.connections.status === 'loading'
  const isDisconnected = Boolean(devOverride?.disconnected) || (aiState.connections.status === 'ready' && connectedList.length === 0)

  const atIdx = TABS.findIndex(item => item.value === tab)
  const ahead = atIdx >= fromIdx

  const pickTab = (next: SpaceTab) => {
    setFromIdx(atIdx)
    setTab(next)
    setSelectedId(null)
    setEditingStart(null)
  }

  const openCourseById = (id: string) => {
    setTab('courses')
    setSelectedId(id)
    setEditingStart(null)
  }

  const handleOpenInSyntax = async (course: MadeCourse) => {
    const ready = await ensureCourseOpenable(course)
    if (!ready.ok) {
      notify(ready.say, { tone: 'error', source: 'create' })
      return
    }
    onClose?.()
    navigate(`/course/${encodeURIComponent(ready.value)}`)
  }

  const handleRemove = async (course: MadeCourse) => {
    const reply = await removeMadeCourse(course)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    setSelectedId(null)
    setEditingStart(null)
    setRemovedUndo({ name: course.name, undo: reply.value.undo })
    void loadCourses()
  }

  const slide = reduced
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, x: ahead ? 22 : -22 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: ahead ? -22 : 22 },
        transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const },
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
      className={embedded ? 'sx-space-shell is-embedded' : 'sx-space-shell'}
      data-testid="create-space-body"
      data-state={
        isSignedOut
          ? 'signed-out'
          : isOffline
            ? 'offline'
            : isConnecting
              ? 'connecting'
              : workingJob
                ? 'working'
                : stoppedJob
                  ? 'stopped'
                  : isDisconnected
                    ? 'disconnected'
                    : courses.length > 0
                      ? 'connected-quiet'
                      : coursesLoading
                        ? 'loading'
                        : 'connected-empty'
      }
    >
      {!embedded && !phone && (
        <header className="sx-space-bar">
          <div className="sx-space-bar-left">
            <Button
              ref={backRef}
              variant="quiet"
              aria-label="Back to Syntax"
              data-testid="create-space-back"
              onClick={onClose}
            >
              <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
              Back
            </Button>
            <span className="sx-space-bar-sep" aria-hidden="true" />
            <span className="sx-space-brand">Syntax Create</span>
          </div>
          <div className="sx-space-bar-mid">{!selectedCourse && tabsControl}</div>
          <div className="sx-space-bar-right" aria-hidden="true" />
        </header>
      )}

      {(phone || embedded) && !selectedCourse && (
        <div className={phone ? 'sx-space-phone-tabs' : 'sx-space-embedded-tabs'}>
          {tabsControl}
        </div>
      )}

      <div ref={bodyRef} className="sx-space-body">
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

        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={editingStart !== null && selectedCourse ? `edit-${selectedCourse.id}` : selectedCourse ? `course-${selectedCourse.id}` : tab}
            className={editingStart !== null ? 'sx-space-page is-wide' : 'sx-space-page'}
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
                      setSelectedId(null)
                      setDirectError(null)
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
                workingJob={workingJob}
                stoppedJob={stoppedJob}
                isConnecting={isConnecting}
                isOffline={isOffline}
                isSignedOut={isSignedOut}
                isDisconnected={isDisconnected}
                onOpenCourse={openCourseById}
                onGoConnect={() => pickTab('connect')}
                onGoAi={() => pickTab('ai')}
                onRetry={() => {
                  void refreshConnections()
                  void loadCourses()
                }}
                onSignIn={() => {
                  onClose?.()
                  navigate('/profile')
                }}
              />
            )}

            {tab === 'courses' && selectedCourse && editingStart === null && (
              <CourseDetailView
                course={selectedCourse}
                doc={selectedDoc}
                startPublishOpen={Boolean(autoOpenPublish && selectedCourse.id === initialCourseId)}
                onBack={() => {
                  setSelectedId(null)
                  setDirectCourse(null)
                }}
                onOpen={() => void handleOpenInSyntax(selectedCourse)}
                onEditWords={start => setEditingStart(start)}
                onUpdated={next => {
                  setCourses(all => all.map(item => (item.id === next.id ? next : item)))
                  if (directCourse?.id === next.id) setDirectCourse(next)
                }}
                onRemove={() => void handleRemove(selectedCourse)}
                onViewProfile={path => {
                  onClose?.()
                  navigate(path)
                }}
              />
            )}

            {tab === 'courses' && selectedCourse && editingStart !== null && selectedDoc && (
              <CreateEdit
                course={selectedCourse}
                doc={selectedDoc}
                startKey={editingStart || null}
                onSaved={next => {
                  setCourses(all => all.map(item => (item.id === next.id ? next : item)))
                  if (next.doc) setSelectedDoc(next.doc)
                }}
                onOpen={() => void handleOpenInSyntax(selectedCourse)}
                onBack={() => setEditingStart(null)}
              />
            )}

            {tab === 'ai' && (
              <YourAiTab
                connections={connectedList}
                jobs={aiState.activity.jobs}
                isConnecting={isConnecting}
                isOffline={isOffline}
                isSignedOut={isSignedOut}
                onConnect={() => pickTab('connect')}
                onOpenCourse={openCourseById}
                onNavigate={path => {
                  onClose?.()
                  navigate(path)
                }}
                onRetry={() => void refreshConnections()}
                onSignIn={() => {
                  onClose?.()
                  navigate('/profile')
                }}
              />
            )}

            {tab === 'connect' && <ConnectTab />}
          </m.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
