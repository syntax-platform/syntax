// TRIAL, never merged: Syntax Create, what the Create button opens once an AI is connected. Before that
// it stays the original pop-up. On a desk it rises over Syntax like the old Canvas layer; on a phone it is
// a tall sheet you swipe down. Three tabs: Your Courses, Your AI, Connect. Four of Syntax's own sample
// courses stand in for courses the person made; what the AI did is invented.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, LayoutGroup, m } from 'framer-motion'
import { Drawer } from 'vaul'
import { ArrowLeft, Check, ExternalLink, Globe, Lock, Pencil, Play, Plus, Trash2, Undo2, X } from 'lucide-react'
import { CourseObject, hasCourseObject } from '../../course/pictures'
import { getSampleCourses } from '../../courses/samples'
import type { SiteCourse } from '../../courses/types'
import { CourseGround, courseColorVars } from '../../home/HomeDecor'
import '../../home/home.css'
import { aiChoice } from '../ai'
import type { AiName } from '../contract'
import { ConnectPanel } from '../connect/ConnectPanel'
import { CONNECT_ROUTES } from '../connect/routes'
import { closeCreate, type CreateSheetRequest } from '../createSheetState'
import { usePhone, usePrefersReducedMotion } from '../useMedia'
import { Key } from '../../ui/key'
import { CreateEdit } from './CreateEdit'
import '../../canvas/canvasLayer.css'
import '../../ui/sheet/sheet.css'
import './createSpace.css'

const CONNECTED: AiName = 'claude'
const MINE = ['sample-patterns-in-sound', 'sample-orbits-and-gravity', 'sample-springs-and-pendulums', 'sample-sorting-and-order']
const CHANGED = ['Changed today', 'Changed yesterday', 'Changed 9 Dec', 'Changed 4 Dec']
const KIND_NAMES: Record<string, string> = {
  text: 'Read',
  'choose-one': 'Choose One',
  'choose-many': 'Choose Many',
  keypad: 'Keypad',
  plot: 'Graph',
  'match-pairs': 'Match Pairs',
  'put-in-order': 'Put in Order',
  'build-from-tiles': 'Build From Tiles',
}
// Each component at a glance: its name, what the learner does, and a small drawing of it.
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
const TABS = [
  ['courses', 'Your Courses'],
  ['ai', 'Your AI'],
  ['connect', 'Connect'],
] as const
type Tab = (typeof TABS)[number][0]

export function CreateSpace({ request }: { request: CreateSheetRequest | null }) {
  const phone = usePhone()
  const reduced = usePrefersReducedMotion()
  const open = request !== null
  const back = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (phone) return
    if (open) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      requestAnimationFrame(() => back.current?.focus({ preventScroll: true }))
      const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !(event.target instanceof HTMLElement && event.target.isContentEditable)) closeCreate()
      }
      window.addEventListener('keydown', onKey)
      return () => window.removeEventListener('keydown', onKey)
    }
    returnFocus.current?.focus()
    returnFocus.current = null
  }, [open, phone])

  if (phone) {
    return (
      <Drawer.Root open={open} onOpenChange={next => !next && closeCreate()} direction="bottom" dismissible closeThreshold={0.25} modal>
        <Drawer.Portal>
          <Drawer.Overlay className="sx-sheet-overlay" />
          <Drawer.Content
            className="sx-sheet-content sx-space-sheet"
            data-testid="create-space"
            aria-describedby={undefined}
            // Escape while typing in the editor ends the typing; it does not close the sheet.
            onEscapeKeyDown={event => {
              if (event.target instanceof HTMLElement && event.target.isContentEditable) event.preventDefault()
            }}
          >
            <div className="sx-sheet-handle-row">
              <Drawer.Handle className="sx-sheet-handle" />
            </div>
            <Space
              phone
              reduced={reduced}
              topic={request?.topic ?? ''}
              title={<Drawer.Title className="sx-space-name">Syntax Create</Drawer.Title>}
              close={
                <button type="button" className="sx-icon-btn sx-sheet-close" aria-label="Close" onClick={closeCreate}>
                  <X size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              }
            />
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    )
  }

  return (
    <AnimatePresence>
      {open && (
        <m.div
          key="space"
          className="sx-canvas-layer sx-space"
          role="dialog"
          aria-modal="true"
          aria-label="Syntax Create"
          data-testid="create-space"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <Space
            phone={false}
            reduced={reduced}
            topic={request?.topic ?? ''}
            title={<span className="sx-space-name">Syntax Create</span>}
            close={
              <button ref={back} type="button" className="sx-canvas-back sx-pressable" aria-label="Back to Syntax" onClick={closeCreate}>
                <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
              </button>
            }
          />
        </m.div>
      )}
    </AnimatePresence>
  )
}

function Space({ phone, reduced, topic, title, close }: { phone: boolean; reduced: boolean; topic: string; title: ReactNode; close: ReactNode }) {
  const [tab, setTab] = useState<Tab>('courses')
  const [from, setFrom] = useState(0)
  const [course, setCourse] = useState<string | null>(null)
  // Editing: null when not, else the lesson to open at ('' for the first).
  const [editing, setEditing] = useState<string | null>(null)
  const body = useRef<HTMLDivElement>(null)
  // Every tab, course and editor opens at its top.
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0
  }, [tab, course, editing])
  const courses = useMemo(() => {
    const all = getSampleCourses()
    return MINE.map(id => all.find(item => item.id === id)).filter((item): item is SiteCourse => Boolean(item))
  }, [])
  const at = TABS.findIndex(([id]) => id === tab)
  const pick = (next: Tab) => {
    setFrom(at)
    setTab(next)
    setCourse(null)
    setEditing(null)
  }
  const openCourse = (id: string | null) => {
    setCourse(id)
    setEditing(null)
  }
  const ahead = at >= from
  const slide = reduced
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, x: ahead ? 28 : -28 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: ahead ? -28 : 28 },
        transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const },
      }
  const tabs = (
    <LayoutGroup id="create-space-tabs">
      <div className="sx-space-tabs" role="tablist" aria-label="Syntax Create">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className="sx-space-tab" onClick={() => pick(id)}>
            {tab === id && <m.span layoutId="create-space-light" className="sx-space-light" transition={reduced ? { duration: 0 } : { duration: 0.26, ease: [0.22, 1, 0.36, 1] }} />}
            <span className="sx-space-tab-word">{label}</span>
          </button>
        ))}
      </div>
    </LayoutGroup>
  )

  return (
    <>
      {phone ? (
        <div className="sx-space-phonehead">
          <div className="sx-sheet-head">
            {title}
            {close}
          </div>
          {tabs}
        </div>
      ) : (
        <header className="sx-canvas-bar sx-space-bar">
          {close}
          {title}
          {tabs}
        </header>
      )}
      <div ref={body} className="sx-space-body">
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={editing !== null ? `edit-${course}` : course ? `course-${course}` : tab}
            className={editing !== null ? 'sx-space-page is-wide' : 'sx-space-page'}
            {...slide}
          >
            {tab === 'courses' && !course && <Courses courses={courses} open={openCourse} />}
            {tab === 'courses' && course && editing === null && (
              <CourseView
                course={courses.find(item => item.id === course) ?? courses[0]}
                index={Math.max(0, MINE.indexOf(course))}
                back={() => openCourse(null)}
                edit={lesson => setEditing(lesson)}
              />
            )}
            {tab === 'courses' && course && editing !== null && (
              <CreateEdit
                course={courses.find(item => item.id === course) ?? courses[0]}
                aiName={aiChoice(CONNECTED).label}
                start={editing || null}
                back={() => setEditing(null)}
              />
            )}
            {tab === 'ai' && <YourAi connect={() => pick('connect')} />}
            {tab === 'connect' && <Connect topic={topic} />}
          </m.div>
        </AnimatePresence>
      </div>
    </>
  )
}

// ---- Your Courses ----

function Art({ course, big = false }: { course: SiteCourse; big?: boolean }) {
  return (
    <span className={big ? 'sx-space-art sx-home-up-art sx-space-art-big' : 'sx-space-art sx-home-up-art'} style={courseColorVars(course.cover.hue)}>
      <CourseGround courseId={course.id} />
      {hasCourseObject(course.id) && <CourseObject courseId={course.id} className="sx-space-object" />}
    </span>
  )
}

function Courses({ courses, open }: { courses: SiteCourse[]; open: (id: string) => void }) {
  const ai = aiChoice(CONNECTED)
  return (
    <>
      <div className="sx-space-intro">
        <h1 className="sx-space-title">Your Courses</h1>
        <p className="sx-space-lead">Everything you made with {ai.label}. Open one to see every page, share it, or change it.</p>
      </div>
      <ul className="sx-space-grid">
        {courses.map((course, index) => (
          <li key={course.id}>
            <button type="button" className="sx-space-card" onClick={() => open(course.id)}>
              <Art course={course} />
              <span className="sx-space-card-words">
                <span className="sx-space-card-name">{course.name}</span>
                <span className="sx-space-card-meta">
                  {course.lessons.length} lessons · {CHANGED[index]}
                </span>
                <Who shared={index === 0} />
              </span>
            </button>
          </li>
        ))}
        <li>
          <a className="sx-space-card sx-space-new" href={ai.href} target="_blank" rel="noreferrer">
            <span className="sx-space-new-mark">
              <Plus size={22} strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="sx-space-card-name">Make Another</span>
            <span className="sx-space-card-meta">Ask {ai.label} for a course on anything.</span>
          </a>
        </li>
      </ul>
    </>
  )
}

function Who({ shared }: { shared: boolean }) {
  return (
    <span className="sx-space-who">
      {shared ? <Globe size={13} strokeWidth={2} aria-hidden="true" /> : <Lock size={13} strokeWidth={2} aria-hidden="true" />}
      {shared ? 'Anyone With the Link' : 'Only You'}
    </span>
  )
}

function CourseView({ course, index, back, edit }: { course: SiteCourse; index: number; back: () => void; edit: (lesson: string) => void }) {
  const ai = aiChoice(CONNECTED)
  const [shared, setShared] = useState(index === 0)
  const [copied, setCopied] = useState(false)
  const [sure, setSure] = useState(false)
  const pages = course.lessons.reduce((sum, lesson) => sum + (lesson.pages?.length ?? 0), 0)
  return (
    <>
      <Key tone="quiet" size="small" width="words" className="sx-space-back" onClick={back}>
        <ArrowLeft aria-hidden="true" />
        Your Courses
      </Key>
      <div className="sx-space-course-top">
        <Art course={course} big />
        <div className="sx-space-course-words">
          <h1 className="sx-space-title">{course.name}</h1>
          <p className="sx-space-lead">
            {course.lessons.length} lessons · {pages} pages · Made with {ai.label} · {CHANGED[index]}
          </p>
          <div className="sx-space-actions">
            <Key size="small" width="words">
              <Play aria-hidden="true" />
              Play
            </Key>
            <Key tone="quiet" size="small" width="words" onClick={() => edit('')}>
              <Pencil aria-hidden="true" />
              Edit
            </Key>
            <Key tone="quiet" size="small" width="words" href={ai.href} target="_blank" rel="noreferrer">
              Ask {ai.label}
              <ExternalLink aria-hidden="true" />
            </Key>
            <Key tone="danger" size="small" width="words" onClick={() => setSure(value => !value)}>
              <Trash2 aria-hidden="true" />
              {sure ? 'Press Again to Delete' : 'Delete'}
            </Key>
          </div>
        </div>
      </div>

      <div className="sx-connect-rules sx-space-share">
        <span className="sx-space-share-words">
          <span className="sx-space-parts-title">Who can open it</span>
          <span>{shared ? 'Anyone you send the link to.' : 'Only you, on any device you sign in on.'}</span>
        </span>
        <span className="sx-space-seg" role="radiogroup" aria-label="Who can open it">
          <button type="button" role="radio" aria-checked={!shared} onClick={() => setShared(false)}>
            Only You
          </button>
          <button type="button" role="radio" aria-checked={shared} onClick={() => setShared(true)}>
            Anyone With the Link
          </button>
        </span>
        {shared && (
          <Key tone="quiet" size="small" width="words" onClick={() => setCopied(true)}>
            {copied && <Check aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy Link'}
          </Key>
        )}
      </div>

      <h2 className="sx-space-label">Lessons</h2>
      <ol className="sx-space-lessons">
        {course.lessons.map((lesson, lessonIndex) => (
          <li key={lesson.id}>
            <button type="button" className="sx-space-pagecard sx-space-lessonrow" onClick={() => edit(lesson.id)}>
              <span className="sx-space-lessonnum">{lessonIndex + 1}</span>
              <span className="sx-space-lessonwords">
                <span className="sx-space-card-name">{lesson.name}</span>
                <span className="sx-space-card-meta">
                  {(lesson.pages ?? []).length} pages: {[...new Set((lesson.pages ?? []).map(page => KIND_NAMES[page.kind] ?? page.kind))].join(', ')}
                </span>
              </span>
              <span className="sx-space-lessongo">
                <Pencil size={15} strokeWidth={2} aria-hidden="true" />
                Edit
              </span>
            </button>
          </li>
        ))}
      </ol>
    </>
  )
}

// ---- Your AI ----

function YourAi({ connect }: { connect: () => void }) {
  const ai = aiChoice(CONNECTED)
  const [undone, setUndone] = useState(false)
  const [sure, setSure] = useState(false)
  return (
    <div className="sx-space-narrow">
      <div className="sx-space-intro">
        <h1 className="sx-space-title">Your AI</h1>
        <p className="sx-space-lead">The AIs that can make courses for you, and what they did.</p>
      </div>
      <div className="sx-space-device">
        <span className="sx-connect-mark">
          <img src={ai.mark} alt="" width={26} height={26} />
        </span>
        <span className="sx-connect-ai-text">
          <span className="sx-connect-ai-name">{ai.label}</span>
          <span className="sx-connect-ai-who sx-space-on">Connected since 12 Dec</span>
        </span>
        <span className="sx-space-device-actions">
          <Key tone="quiet" size="small" width="words" href={ai.href} target="_blank" rel="noreferrer">
            Open {ai.label}
            <ExternalLink aria-hidden="true" />
          </Key>
          <Key tone="danger" size="small" width="words" onClick={() => setSure(value => !value)}>
            {sure ? 'Press Again' : 'Disconnect'}
          </Key>
        </span>
      </div>
      <button type="button" className="sx-connect-ai sx-space-add" onClick={connect}>
        <span className="sx-connect-mark sx-space-plus">
          <Plus size={20} strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="sx-connect-ai-text">
          <span className="sx-connect-ai-name">Connect Another AI</span>
          <span className="sx-connect-ai-who">ChatGPT or Gemini</span>
        </span>
      </button>

      <h2 className="sx-space-label">What {ai.label} Did</h2>
      <ol className="sx-connect-steps">
        <Line title={undone ? 'Took back Patterns in Sound' : 'Made Patterns in Sound'} detail="Today, 14:02">
          <Key tone="quiet" size="small" width="words" onClick={() => setUndone(value => !value)}>
            <Undo2 aria-hidden="true" />
            {undone ? 'Redo' : 'Undo'}
          </Key>
        </Line>
        <Line title="Added a lesson to Orbits and Gravity" detail="Yesterday" />
        <Line title="Fixed a question in Springs and Pendulums" detail="9 December" />
      </ol>
      <p className="sx-connect-rules">{CONNECT_ROUTES[CONNECTED].ask}</p>
    </div>
  )
}

function Line({ title, detail, children }: { title: string; detail: string; children?: ReactNode }) {
  return (
    <li className="sx-connect-step sx-space-line">
      <span className="sx-connect-words">
        <span className="sx-connect-step-title">{title}</span>
        <span className="sx-connect-step-detail">{detail}</span>
      </span>
      {children}
    </li>
  )
}

// ---- Connect: the original pop-up's own steps, and what Syntax supports ----

function Connect({ topic }: { topic: string }) {
  return (
    <div className="sx-space-two">
      <div>
        <div className="sx-space-intro">
          <h1 className="sx-space-title">Connect</h1>
          <p className="sx-space-lead">Connect it once. Then ask it for any course.</p>
        </div>
        <ConnectPanel topic={topic} />
      </div>
      <div>
        <h2 className="sx-space-label sx-space-label-top">Course Components</h2>
        <p className="sx-space-lead sx-space-lead-small">Every page of a course is one of these. Your AI picks them, and each one checks the answer and says why.</p>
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
