// Syntax Create once an AI is connected (plan/blueprints/create-connected.md).
// On a desk it is a full layer over Syntax with the same back button as Settings; on a phone it is the
// shared swipe-down Sheet. Three tabs: Your Courses, Your AI (centred), and Connect.
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { useLocation } from 'wouter'
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Lock,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Undo2,
} from 'lucide-react'
import type { CourseDoc } from '@syntax-platform/course'
import { useAccount } from '../../account'
import { AiMark } from '../../ai/AiMark'
import { disconnectAi, refreshConnections, undoJob, useAi } from '../../ai/aiStore'
import { whenInWords, whenWords } from '../../ai/names'
import { openPlace } from '../../ai/openPlace'
import type { AiConnection, AiJob } from '../../ai/types'
import { CourseCover } from '../../components/CourseCover'
import { copyText } from '../../core/copyText'
import { logInfo, logWarn } from '../../core/log'
import { notify } from '../../notice/notify'
import { Button, IconButton, TextInput } from '../../ui/action'
import { ConfirmDialog, Dialog } from '../../ui/dialog'
import { Island, IslandHeader } from '../../ui/island'
import { Key } from '../../ui/key'
import { LoadingBlock } from '../../ui/loading'
import { MenuItem, MenuPanel, MenuSeparator } from '../../ui/menu'
import { Row, RowList } from '../../ui/page'
import { Sheet } from '../../ui/sheet'
import { StateBlock } from '../../ui/state'
import { CapsuleControl } from '../../ui/tabs'
import { usePhone, usePrefersReducedMotion } from '../../ui/useMedia'
import { aiChoice } from '../ai'
import { ConnectPanel } from '../connect/ConnectPanel'
import { CONNECT_ROUTES, connectLink } from '../connect/routes'
import type { AiName } from '../contract'
import { closeCreate, type CreateSheetRequest } from '../createSheetState'
import {
  coverOfMade,
  ensureCourseOpenable,
  listMadeCourses,
  publishMadeCourse,
  readDevAiOverride,
  readDevCreatePreset,
  readMadeCourseById,
  readMadeCourseDoc,
  removeMadeCourse,
  renameMadeCourse,
  subscribeMadeCourses,
  unpublishMadeCourse,
  type MadeCourse,
  type PublishOutcome,
} from './createClient'
import { kindName, PageMiniPreview } from '../pagePreview'
import { CreateEdit } from './CreateEdit'
import './createSpace.css'

export type SpaceTab = 'courses' | 'ai' | 'connect'

const TABS: { value: SpaceTab; label: string }[] = [
  { value: 'courses', label: 'Your Courses' },
  { value: 'ai', label: 'Your AI' },
  { value: 'connect', label: 'Connect' },
]

const A = 'var(--sx-accent)'
const COMPONENTS: { name: string; does: string; draw: ReactNode }[] = [
  { name: 'Read', does: 'Read a short idea', draw: <><rect x="4" y="6" width="18" height="15" rx="3" fill={A} opacity="0.3" /><path d="M27 9h32M27 15h24M4 27h55M4 33h55M4 39h36" /></> },
  { name: 'Choose One', does: 'Pick the right answer', draw: <><rect x="4" y="3" width="56" height="10" rx="5" /><rect x="4" y="17" width="56" height="10" rx="5" stroke={A} /><rect x="4" y="31" width="56" height="10" rx="5" /><circle cx="11" cy="22" r="2.6" fill={A} stroke="none" /></> },
  { name: 'Choose Many', does: 'Pick every right one', draw: <><rect x="4" y="3" width="56" height="10" rx="4" stroke={A} /><rect x="4" y="17" width="56" height="10" rx="4" /><rect x="4" y="31" width="56" height="10" rx="4" stroke={A} /><path d="M8.5 8l2 2 3.5-4M8.5 36l2 2 3.5-4" stroke={A} /></> },
  { name: 'Keypad', does: 'Type a number', draw: <><rect x="14" y="2" width="36" height="10" rx="3" /><path d="M20 7h8" stroke={A} /><g fill="currentColor" stroke="none" opacity="0.5"><rect x="14" y="16" width="10" height="7" rx="2" /><rect x="27" y="16" width="10" height="7" rx="2" /><rect x="40" y="16" width="10" height="7" rx="2" /><rect x="14" y="26" width="10" height="7" rx="2" /><rect x="27" y="26" width="10" height="7" rx="2" /><rect x="40" y="26" width="10" height="7" rx="2" /><rect x="14" y="36" width="23" height="7" rx="2" /></g><rect x="40" y="36" width="10" height="7" rx="2" fill={A} stroke="none" /></> },
  { name: 'Graph', does: 'Drag and watch it move', draw: <><path d="M6 3v30h54" /><path d="M8 31C22 30 30 22 36 12s14-8 22-9" stroke={A} /><path d="M10 40h44" /><circle cx="36" cy="40" r="3.4" fill={A} stroke="none" /></> },
  { name: 'Match Pairs', does: 'Join each pair', draw: <><rect x="3" y="4" width="18" height="9" rx="3" /><rect x="3" y="17" width="18" height="9" rx="3" /><rect x="3" y="30" width="18" height="9" rx="3" /><rect x="43" y="4" width="18" height="9" rx="3" /><rect x="43" y="17" width="18" height="9" rx="3" /><rect x="43" y="30" width="18" height="9" rx="3" /><path d="M21 8.5L43 34.5M21 21.5L43 8.5" stroke={A} /></> },
  { name: 'Put in Order', does: 'Drag steps into place', draw: <><g fill={A} stroke="none"><circle cx="9" cy="8" r="4" /><circle cx="9" cy="22" r="4" opacity="0.6" /><circle cx="9" cy="36" r="4" opacity="0.3" /></g><rect x="17" y="3" width="43" height="10" rx="4" /><rect x="17" y="17" width="43" height="10" rx="4" /><rect x="17" y="31" width="43" height="10" rx="4" /></> },
  { name: 'Build From Tiles', does: 'Make it from tiles', draw: <><path d="M5 12h10M21 9l4 4m0-4l-4 4" /><rect x="31" y="4" width="14" height="13" rx="3" stroke={A} strokeDasharray="3 2.5" /><path d="M50 10h8M50 14h8" /><rect x="8" y="28" width="12" height="12" rx="3" /><rect x="26" y="28" width="12" height="12" rx="3" fill={A} opacity="0.3" /><rect x="44" y="28" width="12" height="12" rx="3" /></> },
]

function aiHrefForName(name: string): string {
  const lower = name.toLowerCase()
  if (lower.includes('claude')) return aiChoice('claude').href
  if (lower.includes('gemini')) return aiChoice('gemini').href
  if (lower.includes('chatgpt') || lower.includes('openai')) return aiChoice('chatgpt').href
  return aiChoice('claude').href
}

function aiKeyForName(name: string): AiName | null {
  const lower = name.toLowerCase()
  if (lower.includes('claude')) return 'claude'
  if (lower.includes('gemini')) return 'gemini'
  if (lower.includes('chatgpt') || lower.includes('openai')) return 'chatgpt'
  return null
}

function formatSince(at: number): string {
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function formatChanged(at: number): string {
  return `Changed ${whenInWords(at)}`
}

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
  const primaryAi = connectedList[0] ?? null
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

// ---- Your Courses ----

function YourCoursesTab({
  courses,
  loading,
  error,
  connected,
  workingJob,
  stoppedJob,
  isConnecting,
  isOffline,
  isSignedOut,
  isDisconnected,
  onOpenCourse,
  onGoConnect,
  onGoAi,
  onRetry,
  onSignIn,
}: {
  courses: MadeCourse[]
  loading: boolean
  error: string | null
  connected: AiConnection[]
  workingJob: AiJob | null
  stoppedJob: AiJob | null
  isConnecting: boolean
  isOffline: boolean
  isSignedOut: boolean
  isDisconnected: boolean
  onOpenCourse: (id: string) => void
  onGoConnect: () => void
  onGoAi: () => void
  onRetry: () => void
  onSignIn: () => void
}) {
  const [query, setQuery] = useState('')
  const primaryAi = connected[0] ?? null
  const primaryName = primaryAi?.name ?? 'Claude'
  const showSearch = courses.length > 6

  const filtered = useMemo(() => {
    const clean = query.trim().toLowerCase()
    if (!clean) return courses
    return courses.filter(
      item =>
        item.name.toLowerCase().includes(clean) ||
        (item.subject?.toLowerCase().includes(clean) ?? false),
    )
  }, [courses, query])

  if (isSignedOut) {
    return (
      <div className="sx-space-center">
        <StateBlock
          title="Sign In to Use Create"
          description="Your AI makes courses inside your own account, so it needs to know they are yours."
          primaryAction={{ label: 'Sign In', onClick: onSignIn }}
        />
      </div>
    )
  }

  return (
    <div className="sx-space-courses" data-testid="space-your-courses">
      <div className="sx-space-plate">
        <div className="sx-space-plate-main">
          <div className="sx-space-plate-top">
            <h1 className="sx-space-title">Your Courses</h1>
            <StatusLine
              connected={connected}
              workingJob={workingJob}
              stoppedJob={stoppedJob}
              isConnecting={isConnecting}
              isOffline={isOffline}
              isDisconnected={isDisconnected}
              onOpenCourse={onOpenCourse}
              onGoConnect={onGoConnect}
              onGoAi={onGoAi}
            />
          </div>
          <p className="sx-space-lead">
            {courses.length === 0
              ? 'Courses you make with your AI appear here.'
              : `${courses.length} ${courses.length === 1 ? 'course' : 'courses'}. Open one to check its pages, edit words, or publish.`}
          </p>
        </div>

        <div className="sx-space-head-actions">
          {showSearch && (
            <div className="sx-space-search-wrap">
              <Search className="sx-space-search-icon" size={15} strokeWidth={2} aria-hidden="true" />
              <TextInput
                type="search"
                className="sx-space-search-input"
                placeholder="Find a course"
                aria-label="Find a course"
                value={query}
                onChange={event => setQuery(event.target.value)}
                data-testid="space-course-search"
              />
            </div>
          )}
          {primaryAi && (
            <Key
              tone="quiet"
              size="small"
              width="words"
              href={aiHrefForName(primaryAi.name)}
              target="_blank"
              rel="noreferrer"
              data-testid="space-open-primary-ai"
            >
              Open {primaryAi.name}
              <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
            </Key>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingBlock height={180} label="Loading your courses" />
      ) : error && courses.length === 0 ? (
        <StateBlock
          art={isOffline ? 'offline' : 'failed'}
          role="alert"
          title={isOffline ? "You're Offline" : 'Your Courses Could Not Be Loaded'}
          description={error}
          primaryAction={{ label: 'Try Again', onClick: onRetry }}
        />
      ) : isConnecting && courses.length === 0 ? (
        <div className="sx-space-empty-card" data-testid="space-connecting">
          <LoadingBlock height={110} label="Connecting your AI" />
          <p className="sx-space-empty-line">Waiting for your AI to finish connecting.</p>
        </div>
      ) : courses.length === 0 ? (
        <div className="sx-space-empty-card" data-testid="space-empty-courses">
          <StateBlock
            title="Nothing Made Yet"
            description={
              primaryAi
                ? `Ask ${primaryName} for a course on anything, and it will appear here.`
                : 'Connect an AI, then ask it for any course.'
            }
            primaryAction={
              primaryAi
                ? {
                    label: `Open ${primaryName}`,
                    onClick: () => window.open(aiHrefForName(primaryName), '_blank', 'noopener,noreferrer'),
                  }
                : { label: 'Connect an AI', onClick: onGoConnect }
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <StateBlock
          compact
          title="No Matching Courses"
          description={`Nothing in your courses matched "${query.trim()}".`}
          primaryAction={{ label: 'Clear Search', onClick: () => setQuery('') }}
        />
      ) : (
        <ul className="sx-space-grid" data-testid="space-course-grid">
          {filtered.map(course => {
            const cover = coverOfMade(course)
            return (
              <li key={course.id}>
                <button
                  type="button"
                  className="sx-space-card"
                  data-testid={`space-course-card-${course.id}`}
                  onClick={() => onOpenCourse(course.id)}
                >
                  <div className="sx-space-card-cover">
                    <CourseCover
                      course={{
                        id: course.id,
                        name: course.name,
                        completedLessons: 0,
                        totalLessons: Math.max(course.lessons, 1),
                        hasOpenedLesson: false,
                        hue: cover.hue,
                        art: cover.art,
                      }}
                      showBadgeSlot={false}
                      showProgressLine={false}
                    />
                  </div>
                  <span className="sx-space-card-words">
                    <span className="sx-space-card-name" title={course.name}>
                      {course.name}
                    </span>
                    <span className="sx-space-card-meta">
                      {course.lessons} {course.lessons === 1 ? 'lesson' : 'lessons'} · {formatChanged(course.updatedAt)}
                    </span>
                    <span className="sx-space-who" data-published={course.listed || undefined}>
                      {course.listed ? (
                        <Globe size={13} strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Lock size={13} strokeWidth={2} aria-hidden="true" />
                      )}
                      {course.listed ? 'Published' : 'Only You'}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** One calm line at the top of Your Courses: AI mark, status, live dot only while working, and the active course. */
function StatusLine({
  connected,
  workingJob,
  stoppedJob,
  isConnecting,
  isOffline,
  isDisconnected,
  onOpenCourse,
  onGoConnect,
  onGoAi,
}: {
  connected: AiConnection[]
  workingJob: AiJob | null
  stoppedJob: AiJob | null
  isConnecting: boolean
  isOffline: boolean
  isDisconnected: boolean
  onOpenCourse: (id: string) => void
  onGoConnect: () => void
  onGoAi: () => void
}) {
  if (isOffline) {
    return (
      <div className="sx-space-status" data-tone="muted" data-testid="space-status-line" role="status">
        <span className="sx-space-status-text">Offline · Showing courses saved on this device</span>
      </div>
    )
  }

  if (isConnecting) {
    return (
      <div className="sx-space-status" data-tone="muted" data-testid="space-status-line" role="status">
        <span className="sx-space-status-text">Connecting your AI...</span>
      </div>
    )
  }

  if (isDisconnected) {
    return (
      <div className="sx-space-status" data-tone="muted" data-testid="space-status-line" role="status">
        <span className="sx-space-status-text">No AI Connected · Everything you made stays here</span>
        <Button size="compact" variant="quiet" onClick={onGoConnect}>
          Connect an AI
        </Button>
      </div>
    )
  }

  const primary = connected[0]
  if (!primary) return null

  const activePlace = workingJob?.steps[0]?.place ?? null
  const stoppedPlace = stoppedJob?.steps[0]?.place ?? null
  const label =
    connected.length > 1
      ? `${connected.map(item => item.name).join(' and ')} Connected`
      : workingJob
        ? `${primary.name} Working`
        : `${primary.name} Connected`

  return (
    <div
      className="sx-space-status"
      data-working={Boolean(workingJob) || undefined}
      data-testid="space-status-line"
      role="status"
    >
      <AiMark name={workingJob?.aiName ?? primary.name} size={24} live={Boolean(workingJob)} />
      <span className="sx-space-status-label">{label}</span>
      {workingJob && activePlace && (
        <>
          <span className="sx-space-status-sep" aria-hidden="true">·</span>
          <button
            type="button"
            className="sx-space-status-link"
            data-testid="space-status-course"
            onClick={() => onOpenCourse(activePlace.courseId)}
          >
            {activePlace.courseName}
          </button>
        </>
      )}
      {!workingJob && stoppedJob && stoppedPlace && (
        <>
          <span className="sx-space-status-sep" aria-hidden="true">·</span>
          <button
            type="button"
            className="sx-space-status-link"
            data-testid="space-status-stopped"
            onClick={onGoAi}
          >
            Stopped partway in {stoppedPlace.courseName}
          </button>
        </>
      )}
    </div>
  )
}

// ---- Course Detail View ----

function CourseDetailView({
  course,
  doc,
  startPublishOpen = false,
  onBack,
  onOpen,
  onEditWords,
  onUpdated,
  onRemove,
  onViewProfile,
}: {
  course: MadeCourse
  doc: CourseDoc | null
  startPublishOpen?: boolean
  onBack: () => void
  onOpen: () => void
  onEditWords: (startKey: string) => void
  onUpdated: (next: MadeCourse) => void
  onRemove: () => void
  onViewProfile: (path: string) => void
}) {
  const account = useAccount()
  const cover = coverOfMade(course)
  const profileName = account?.displayName || 'Your Profile'

  const [publishOpen, setPublishOpen] = useState(startPublishOpen)
  const [publishing, setPublishing] = useState(false)
  const [publishResult, setPublishResult] = useState<PublishOutcome | null>(null)
  const [unpublishOpen, setUnpublishOpen] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)
  const [renameValue, setRenameValue] = useState(course.name)
  const [renaming, setRenaming] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const moreMenuId = useId()

  useEffect(() => {
    if (startPublishOpen) {
      setPublishResult(null)
      setPublishOpen(true)
    }
  }, [startPublishOpen, course.id])

  const pageTotal = useMemo(
    () => doc?.lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0) ?? 0,
    [doc],
  )

  async function confirmPublish() {
    setPublishing(true)
    const reply = await publishMadeCourse(course)
    setPublishing(false)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    setPublishResult(reply.value)
    onUpdated({
      ...course,
      listed: true,
      publishedVersion: reply.value.publishedVersion,
      maker: { id: account?.uid ?? 'me', name: reply.value.makerName, official: false },
    })
  }

  async function confirmUnpublish() {
    setUnpublishOpen(false)
    const reply = await unpublishMadeCourse(course)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    onUpdated(reply.value)
    notify(`"${course.name}" is now Only You.`, { tone: 'success', source: 'create' })
  }

  async function submitRename() {
    const clean = renameValue.trim()
    if (!clean) return
    setRenaming(true)
    const reply = await renameMadeCourse(course, clean)
    setRenaming(false)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    setRenameOpen(false)
    onUpdated(reply.value)
    notify(`Renamed to "${reply.value.name}".`, { tone: 'success', source: 'create' })
  }

  return (
    <div className="sx-space-course-detail" data-testid="space-course-detail">
      <div className="sx-space-detail-nav">
        <Button variant="quiet" className="sx-space-back-btn" onClick={onBack} data-testid="space-course-back">
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          Your Courses
        </Button>
      </div>

      <Island as="section" className="sx-space-course-hero">
        <div className="sx-space-course-top">
          <div className="sx-space-art-big">
            <CourseCover
              course={{
                id: course.id,
                name: course.name,
                completedLessons: 0,
                totalLessons: Math.max(course.lessons, 1),
                hasOpenedLesson: false,
                hue: cover.hue,
                art: cover.art,
              }}
              showBadgeSlot={false}
              showProgressLine={false}
            />
          </div>

          <div className="sx-space-course-words">
            <div className="sx-space-course-eyebrow">
              <span className="sx-space-who sx-space-who-pill" data-published={course.listed || undefined} data-testid="space-course-state">
                {course.listed ? <Globe size={14} strokeWidth={2} aria-hidden="true" /> : <Lock size={14} strokeWidth={2} aria-hidden="true" />}
                {course.listed ? 'Published' : 'Only You'}
              </span>
              <div className="sx-space-more-wrap">
                <IconButton
                  ref={moreRef}
                  aria-label="More options"
                  aria-haspopup="menu"
                  aria-expanded={moreOpen}
                  aria-controls={moreOpen ? moreMenuId : undefined}
                  data-testid="space-course-more"
                  onClick={() => setMoreOpen(open => !open)}
                >
                  <MoreHorizontal size={20} strokeWidth={2} aria-hidden="true" />
                </IconButton>
                <MenuPanel
                  open={moreOpen}
                  onClose={restoreFocus => {
                    setMoreOpen(false)
                    if (restoreFocus) requestAnimationFrame(() => moreRef.current?.focus())
                  }}
                  id={moreMenuId}
                  ariaLabel={`More options for ${course.name}`}
                  align="end"
                  anchorRef={moreRef}
                  testId="space-course-more-menu"
                >
                  <MenuItem
                    icon={<Pencil size={16} strokeWidth={2} />}
                    onSelect={() => {
                      setMoreOpen(false)
                      setRenameValue(course.name)
                      setRenameOpen(true)
                    }}
                    testId="space-course-rename"
                  >
                    Rename Course
                  </MenuItem>
                  {course.listed && (
                    <MenuItem
                      icon={<Lock size={16} strokeWidth={2} />}
                      onSelect={() => {
                        setMoreOpen(false)
                        setUnpublishOpen(true)
                      }}
                      testId="space-course-unpublish"
                    >
                      Unpublish
                    </MenuItem>
                  )}
                  <MenuSeparator />
                  <MenuItem
                    icon={<Trash2 size={16} strokeWidth={2} />}
                    danger
                    onSelect={() => {
                      setMoreOpen(false)
                      setRemoveOpen(true)
                    }}
                    testId="space-course-remove"
                  >
                    Remove Course
                  </MenuItem>
                </MenuPanel>
              </div>
            </div>

            <h1 className="sx-space-title">{course.name}</h1>
            {course.description && <p className="sx-space-course-desc">{course.description}</p>}
            <p className="sx-space-lead">
              {course.lessons} {course.lessons === 1 ? 'lesson' : 'lessons'}
              {pageTotal > 0 ? ` · ${pageTotal} ${pageTotal === 1 ? 'page' : 'pages'}` : ''}
              {course.aiName ? ` · With ${course.aiName}` : ''}
              {` · ${formatChanged(course.updatedAt)}`}
            </p>

            <div className="sx-space-actions">
              <Key size="small" width="words" onClick={onOpen} data-testid="space-course-open">
                <Play size={15} strokeWidth={2.2} aria-hidden="true" />
                Open
              </Key>
              {!course.listed ? (
                <Key
                  tone="quiet"
                  size="small"
                  width="words"
                  onClick={() => {
                    setPublishResult(null)
                    setPublishOpen(true)
                  }}
                  data-testid="space-course-publish"
                >
                  <Globe size={15} strokeWidth={2} aria-hidden="true" />
                  Publish
                </Key>
              ) : (
                <Key
                  tone="quiet"
                  size="small"
                  width="words"
                  onClick={() => onViewProfile('/profile')}
                  data-testid="space-course-view-profile"
                >
                  <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
                  View on Profile
                </Key>
              )}
              {doc && (
                <Button variant="outline" onClick={() => onEditWords('')} data-testid="space-course-edit">
                  <Pencil size={15} strokeWidth={2} aria-hidden="true" />
                  Edit Words
                </Button>
              )}
            </div>
          </div>
        </div>
      </Island>

      <Island as="section" className="sx-space-lessons-island">
        <IslandHeader
          title="Lessons and Pages"
          subtitle={doc && doc.lessons.length > 0 ? 'Select any page to edit its words directly.' : undefined}
        />
        {!doc ? (
          <LoadingBlock height={120} label="Loading course pages" />
        ) : doc.lessons.length === 0 ? (
          <p className="sx-space-lead">No lessons yet.</p>
        ) : (
          <div className="sx-space-lessons-wrap">
            {doc.lessons.map((lesson, lessonIndex) => (
              <section key={lesson.id} className="sx-space-lesson-group">
                <header className="sx-space-lesson-head">
                  <span className="sx-space-lessonnum">{lessonIndex + 1}</span>
                  <h3 className="sx-space-lesson-title">{lesson.name}</h3>
                  <span className="sx-space-card-meta">
                    {lesson.pages.length} {lesson.pages.length === 1 ? 'page' : 'pages'}
                  </span>
                </header>
                <ol className="sx-space-pages-grid">
                  {lesson.pages.map((page, pageIndex) => (
                    <li key={page.id}>
                      <button
                        type="button"
                        className="sx-space-page-preview"
                        onClick={() => onEditWords(`${lesson.id}/${page.id}`)}
                      >
                        <span className="sx-space-page-preview-top">
                          <span className="sx-space-page-num">Page {pageIndex + 1}</span>
                          <span className="sx-space-page-kind">{kindName(page.kind)}</span>
                        </span>
                        <PageMiniPreview page={page} />
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
      </Island>

      <Dialog
        open={publishOpen}
        title={publishResult ? 'Published' : `Publish "${course.name}"?`}
        onClose={() => setPublishOpen(false)}
        testId="space-publish-dialog"
      >
        {publishResult ? (
          <div className="sx-space-dialog-body">
            <p className="sx-space-dialog-text">
              <strong>{course.name}</strong> is now live on <strong>{publishResult.makerName}</strong>'s profile. Anyone on Syntax can open and learn from it.
            </p>
            <div className="sx-space-dialog-actions">
              <Button variant="outline" onClick={() => setPublishOpen(false)}>
                Done
              </Button>
              <Key size="small" width="words" onClick={() => onViewProfile(publishResult.profilePath)} data-testid="space-publish-view-profile">
                View on Profile
              </Key>
            </div>
          </div>
        ) : (
          <div className="sx-space-dialog-body">
            <p className="sx-space-dialog-text">
              This course will appear on <strong>{profileName}</strong>'s profile under your account name. Only you can publish or unpublish it.
            </p>
            <div className="sx-space-dialog-actions">
              <Button variant="outline" onClick={() => setPublishOpen(false)}>
                Cancel
              </Button>
              <Key size="small" width="words" disabled={publishing} onClick={() => void confirmPublish()} data-testid="space-publish-confirm">
                <Globe size={15} strokeWidth={2} aria-hidden="true" />
                {publishing ? 'Publishing...' : 'Publish'}
              </Key>
            </div>
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={unpublishOpen}
        title={`Unpublish "${course.name}"?`}
        body="It will be taken off your profile and become Only You again. Your course and its pages stay in Syntax Create."
        confirmLabel="Unpublish"
        onConfirm={() => void confirmUnpublish()}
        onCancel={() => setUnpublishOpen(false)}
        testId="space-unpublish-dialog"
      />

      <Dialog
        open={renameOpen}
        title="Rename Course"
        onClose={() => setRenameOpen(false)}
        testId="space-rename-dialog"
      >
        <form
          className="sx-space-dialog-body"
          onSubmit={event => {
            event.preventDefault()
            void submitRename()
          }}
        >
          <label className="sx-edit-group">
            <span className="sx-edit-label">Course Name</span>
            <TextInput
              type="text"
              value={renameValue}
              onChange={event => setRenameValue(event.target.value)}
              data-testid="space-rename-input"
              autoFocus
            />
          </label>
          <div className="sx-space-dialog-actions">
            <Button variant="outline" onClick={() => setRenameOpen(false)}>
              Cancel
            </Button>
            <Key type="submit" size="small" width="words" disabled={!renameValue.trim() || renaming} data-testid="space-rename-save">
              {renaming ? 'Saving...' : 'Save Name'}
            </Key>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={removeOpen}
        title={`Remove "${course.name}"?`}
        body="It leaves Your Courses. You can press Undo right after to put it back."
        confirmLabel="Remove"
        confirmTone="danger"
        onConfirm={() => {
          setRemoveOpen(false)
          onRemove()
        }}
        onCancel={() => setRemoveOpen(false)}
        testId="space-remove-dialog"
      />
    </div>
  )
}

// ---- Your AI (centred) ----

function YourAiTab({
  connections,
  jobs,
  isConnecting,
  isOffline,
  isSignedOut,
  onConnect,
  onOpenCourse,
  onNavigate,
  onRetry,
  onSignIn,
}: {
  connections: AiConnection[]
  jobs: AiJob[]
  isConnecting: boolean
  isOffline: boolean
  isSignedOut: boolean
  onConnect: () => void
  onOpenCourse: (id: string) => void
  onNavigate: (path: string) => void
  onRetry: () => void
  onSignIn: () => void
}) {
  const [leaving, setLeaving] = useState<AiConnection | null>(null)
  const [undoing, setUndoing] = useState<AiJob | null>(null)
  const [showAddress, setShowAddress] = useState(false)
  const [copiedAddr, setCopiedAddr] = useState(false)

  const link = connectLink() ?? `${window.location.origin}/mcp`
  const connectedIds = new Set(connections.map(item => aiKeyForName(item.name)).filter(Boolean))
  const otherAis = (['claude', 'chatgpt', 'gemini'] as AiName[])
    .filter(id => !connectedIds.has(id))
    .map(id => aiChoice(id).label)

  async function confirmDisconnect(connection: AiConnection) {
    setLeaving(null)
    const answer = await disconnectAi(connection.id)
    if (!answer.ok) {
      notify(answer.say, { tone: 'error', source: 'ai' })
      return
    }
    logInfo('ai', 'ai.disconnected', `Disconnected ${connection.name}.`, { id: connection.id })
    notify(`${connection.name} is disconnected. Everything it made stays.`, { tone: 'success', source: 'ai' })
  }

  async function confirmUndoJob(job: AiJob) {
    setUndoing(null)
    const answer = await undoJob(job)
    if (!answer.ok) {
      notify(answer.say, { tone: 'error', source: 'ai' })
      return
    }
    if (answer.value.kept.length) {
      notify(answer.value.kept[0]!, { tone: 'error', source: 'ai' })
      return
    }
    notify(`Undid ${job.aiName}'s work.`, { tone: 'success', source: 'ai' })
  }

  async function copyAddress() {
    const result = await copyText(link, 'ai')
    if (result === 'copied') {
      setCopiedAddr(true)
      notify("Syntax's address is copied.", { tone: 'success', source: 'ai' })
      window.setTimeout(() => setCopiedAddr(false), 2000)
    } else {
      logWarn('ai', 'ai.copy_refused', "The browser did not copy Syntax's address.", {})
      notify('The browser did not copy it. Select the address and copy it yourself.', { tone: 'error', source: 'ai' })
    }
  }

  if (isSignedOut) {
    return (
      <div className="sx-space-narrow">
        <StateBlock
          title="Sign In to Connect an AI"
          description="Your AI works inside your own Syntax account."
          primaryAction={{ label: 'Sign In', onClick: onSignIn }}
        />
      </div>
    )
  }

  if (isOffline) {
    return (
      <div className="sx-space-narrow">
        <StateBlock
          art="offline"
          role="alert"
          title="You're Offline"
          description="Reconnect to see and change your connected AI."
          primaryAction={{ label: 'Try Again', onClick: onRetry }}
        />
      </div>
    )
  }

  const historyHeading =
    connections.length === 1
      ? `What ${connections[0]!.name} Did`
      : 'What Your AIs Did'

  return (
    <div className="sx-space-narrow" data-testid="space-your-ai">
      <div className="sx-space-intro">
        <h1 className="sx-space-title">Your AI</h1>
        <p className="sx-space-lead">The AIs that can make courses for you, and what they did.</p>
      </div>

      <Island as="section" className="sx-space-island" aria-label="Connected AIs">
        {isConnecting ? (
          <LoadingBlock height={120} label="Finding your connected AI" />
        ) : connections.length === 0 ? (
          <StateBlock
            compact
            title="No AI Connected"
            description="Connect Claude, ChatGPT, or Gemini to make and edit courses. Everything already made stays in Your Courses."
            primaryAction={{ label: 'Connect an AI', onClick: onConnect }}
          />
        ) : (
          <RowList data-testid="space-ai-list">
            {connections.map(connection => {
              const working = jobs.some(job => job.state === 'working' && job.aiName === connection.name)
              return (
                <Row
                  key={connection.id}
                  testId={`space-ai-${connection.id}`}
                  icon={<AiMark name={connection.name} size={38} live={working} />}
                  title={connection.name}
                  meta={`Connected ${formatSince(connection.allowedAt)}${connection.lastUsedAt ? ` · Used ${whenInWords(connection.lastUsedAt)}` : ' · Not used yet'}`}
                  end={
                    <span className="sx-space-device-actions">
                      <Key
                        tone="quiet"
                        size="small"
                        width="words"
                        href={aiHrefForName(connection.name)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open {connection.name}
                        <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
                      </Key>
                      <Key
                        tone="danger"
                        size="small"
                        width="words"
                        onClick={() => setLeaving(connection)}
                        data-testid={`space-disconnect-${connection.id}`}
                      >
                        Disconnect
                      </Key>
                    </span>
                  }
                />
              )
            })}
          </RowList>
        )}

        <div className="sx-space-island-divider" />

        <RowList>
          <Row
            testId="space-connect-another"
            icon={
              <span className="sx-space-plus-icon" aria-hidden="true">
                <Plus size={18} strokeWidth={2} />
              </span>
            }
            title="Connect Another AI"
            meta={otherAis.length > 0 ? otherAis.join(' or ') : 'ChatGPT, Gemini, or Claude'}
            onPress={onConnect}
          />
        </RowList>
      </Island>

      <div className="sx-space-address-row">
        {!showAddress ? (
          <Button
            size="compact"
            variant="quiet"
            onClick={() => setShowAddress(true)}
            data-testid="space-show-address"
          >
            <Link2 size={14} strokeWidth={2} aria-hidden="true" />
            Show Address
          </Button>
        ) : (
          <div className="sx-space-address-box" data-testid="space-address-revealed">
            <code className="sx-space-address-url">{link}</code>
            <span className="sx-space-address-actions">
              <Button size="compact" variant="outline" onClick={() => void copyAddress()} data-testid="space-copy-address">
                {copiedAddr ? <Check size={14} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={14} strokeWidth={2} aria-hidden="true" />}
                {copiedAddr ? 'Copied' : 'Copy'}
              </Button>
              <Button size="compact" variant="quiet" onClick={() => setShowAddress(false)}>
                Hide
              </Button>
            </span>
          </div>
        )}
      </div>

      <Island as="section" className="sx-space-island sx-space-history-section" aria-labelledby="space-history-heading" data-testid="space-job-list">
        <IslandHeader title={historyHeading} titleId="space-history-heading" />
        {jobs.length === 0 ? (
          <p className="sx-space-empty-line sx-space-empty-left">Nothing yet. Ask your AI for a course and each change appears here.</p>
        ) : (
          <RowList>
            {jobs.map(job => {
              const firstStep = job.steps[0]
              const title = job.undone
                ? `Undid ${firstStep?.words ?? `work on ${job.aiName}`}`
                : firstStep?.words ?? `${job.aiName} worked on a course`
              const when =
                job.state === 'working'
                  ? 'Working now'
                  : job.state === 'stopped'
                    ? `Stopped partway · ${whenWords(job.lastAt)}`
                    : whenWords(job.lastAt)
              return (
                <Row
                  key={job.id}
                  title={title}
                  meta={`${connections.length > 1 ? `${job.aiName} · ` : ''}${when}`}
                  onPress={
                    firstStep
                      ? () => {
                          if (readDevCreatePreset()) {
                            onOpenCourse(firstStep.place.courseId)
                          } else {
                            void openPlace(firstStep.place, onNavigate)
                          }
                        }
                      : undefined
                  }
                  end={
                    job.canUndo && !job.undone ? (
                      <Key
                        tone="quiet"
                        size="small"
                        width="words"
                        onClick={event => {
                          event.stopPropagation()
                          setUndoing(job)
                        }}
                        data-testid={`space-undo-job-${job.id}`}
                      >
                        <Undo2 size={14} strokeWidth={2} aria-hidden="true" />
                        Undo
                      </Key>
                    ) : undefined
                  }
                />
              )
            })}
          </RowList>
        )}
      </Island>

      {connections[0] && aiKeyForName(connections[0].name) && (
        <p className="sx-connect-rules">{CONNECT_ROUTES[aiKeyForName(connections[0].name)!].ask}</p>
      )}

      <ConfirmDialog
        open={leaving !== null}
        title={leaving ? `Disconnect ${leaving.name}?` : ''}
        body={leaving ? `${leaving.name} can no longer open or change your courses. Everything it made stays.` : ''}
        confirmLabel="Disconnect"
        confirmTone="danger"
        onConfirm={() => leaving && void confirmDisconnect(leaving)}
        onCancel={() => setLeaving(null)}
        testId="space-disconnect-confirm"
      />

      <ConfirmDialog
        open={undoing !== null}
        title={undoing ? `Undo ${undoing.aiName}'s Work?` : ''}
        body={
          undoing
            ? undoing.steps.some(step => step.madeCourse)
              ? `${undoing.aiName} made ${undoing.steps[0]?.place.courseName ?? 'this course'} in this job, so undoing removes the course.`
              : `Every change ${undoing.aiName} made in this job will be taken back. Your own changes stay.`
            : ''
        }
        confirmLabel="Undo Job"
        confirmTone="danger"
        onConfirm={() => undoing && void confirmUndoJob(undoing)}
        onCancel={() => setUndoing(null)}
        testId="space-undo-job-confirm"
      />
    </div>
  )
}

// ---- Connect ----

function ConnectTab() {
  return (
    <div className="sx-space-two" data-testid="space-connect-tab">
      <div>
        <div className="sx-space-intro">
          <h1 className="sx-space-title">Connect</h1>
          <p className="sx-space-lead">Connect it once. Then ask it for any course.</p>
        </div>
        <ConnectPanel />
      </div>
      <div>
        <h2 className="sx-space-label sx-space-label-top">Course Components</h2>
        <p className="sx-space-lead sx-space-lead-small">
          Every page of a course is one of these. Your AI picks them, and each one checks the answer and says why.
        </p>
        <ul className="sx-space-glance">
          {COMPONENTS.map(item => (
            <li key={item.name}>
              <svg viewBox="0 0 64 44" aria-hidden="true">
                {item.draw}
              </svg>
              <span className="sx-space-glance-name">{item.name}</span>
              <span className="sx-space-glance-does">{item.does}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
