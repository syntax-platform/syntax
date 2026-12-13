// TRIAL, never merged: Syntax Create, what the Create button opens once an AI is connected. Before that
// it stays the original pop-up. On a desk it rises over Syntax like the old Canvas layer; on a phone it is
// a tall sheet you swipe down. Three tabs: Your Courses, Your AI, Connect. Four of Syntax's own sample
// courses stand in for courses the person made; what the AI did is invented.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, LayoutGroup, m } from 'framer-motion'
import { Drawer } from 'vaul'
import { ArrowLeft, Check, ExternalLink, Globe, Lock, Play, Plus, Trash2, Undo2, X } from 'lucide-react'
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
const COMPONENT_LINES: [string, string][] = [
  ['Read', 'A short idea, with a picture.'],
  ['Choose One', 'Pick the one right answer.'],
  ['Choose Many', 'Pick every right answer.'],
  ['Keypad', 'Type a number or a sum.'],
  ['Graph', 'Drag a slider and watch it move.'],
  ['Match Pairs', 'Join each one to its partner.'],
  ['Put in Order', 'Drag the steps into place.'],
  ['Build From Tiles', 'Make the answer from tiles.'],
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
        if (event.key === 'Escape') closeCreate()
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
          <Drawer.Content className="sx-sheet-content sx-space-sheet" data-testid="create-space" aria-describedby={undefined}>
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
  const body = useRef<HTMLDivElement>(null)
  // Every tab and every course opens at its top.
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0
  }, [tab, course])
  const courses = useMemo(() => {
    const all = getSampleCourses()
    return MINE.map(id => all.find(item => item.id === id)).filter((item): item is SiteCourse => Boolean(item))
  }, [])
  const at = TABS.findIndex(([id]) => id === tab)
  const pick = (next: Tab) => {
    setFrom(at)
    setTab(next)
    setCourse(null)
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
          <m.div key={course ? `course-${course}` : tab} className="sx-space-page" {...slide}>
            {tab === 'courses' && !course && <Courses courses={courses} open={setCourse} />}
            {tab === 'courses' && course && (
              <CourseView course={courses.find(item => item.id === course) ?? courses[0]} index={Math.max(0, MINE.indexOf(course))} back={() => setCourse(null)} />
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
            <button type="button" className="sx-space-card sx-pressable" onClick={() => open(course.id)}>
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
          <a className="sx-space-card sx-space-new sx-pressable" href={ai.href} target="_blank" rel="noreferrer">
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

function CourseView({ course, index, back }: { course: SiteCourse; index: number; back: () => void }) {
  const ai = aiChoice(CONNECTED)
  const [shared, setShared] = useState(index === 0)
  const [copied, setCopied] = useState(false)
  const [sure, setSure] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const pages = course.lessons.reduce((sum, lesson) => sum + (lesson.pages?.length ?? 0), 0)
  return (
    <>
      <button type="button" className="sx-connect-back sx-pressable" onClick={back}>
        <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
        Your Courses
      </button>
      <div className="sx-space-course-top">
        <Art course={course} big />
        <div className="sx-space-course-words">
          <h1 className="sx-space-title">{course.name}</h1>
          <p className="sx-space-lead">
            {course.lessons.length} lessons · {pages} pages · Made with {ai.label} · {CHANGED[index]}
          </p>
          <div className="sx-space-actions">
            <button type="button" className="sx-space-play sx-pressable">
              <Play size={15} strokeWidth={2.4} aria-hidden="true" />
              Play
            </button>
            <a className="sx-connect-action sx-pressable" href={ai.href} target="_blank" rel="noreferrer">
              Ask {ai.label} for Changes
              <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
            </a>
            <button type="button" className="sx-connect-action sx-pressable sx-space-danger" onClick={() => setSure(value => !value)}>
              <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
              {sure ? 'Press Again to Delete' : 'Delete'}
            </button>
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
          <button type="button" className="sx-connect-action sx-pressable" onClick={() => setCopied(true)}>
            {copied && <Check size={15} strokeWidth={2.4} aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>
        )}
      </div>

      <h2 className="sx-space-label">Every Page</h2>
      {course.lessons.map((lesson, lessonIndex) => (
        <section key={lesson.id} className="sx-space-lesson">
          <h3 className="sx-space-lesson-name">
            <span>Lesson {lessonIndex + 1}</span>
            {lesson.name}
          </h3>
          <ol className="sx-space-pages">
            {(lesson.pages ?? []).map((page, pageIndex) => {
              const input = page.input as { prompt?: string; title?: string }
              const id = `${lesson.id}/${page.id}`
              return (
                <li key={page.id}>
                  <button type="button" className="sx-space-pagecard sx-pressable" aria-pressed={picked === id} onClick={() => setPicked(picked === id ? null : id)}>
                    <span className="sx-space-pagecard-top">
                      <span className="sx-space-kind">{KIND_NAMES[page.kind] ?? page.kind}</span>
                      <span className="sx-space-pagenum">{pageIndex + 1}</span>
                    </span>
                    <span className="sx-space-pagecard-text">{input.title ?? input.prompt ?? ''}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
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
          <a className="sx-connect-action sx-pressable" href={ai.href} target="_blank" rel="noreferrer">
            Open {ai.label}
            <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
          </a>
          <button type="button" className="sx-connect-action sx-pressable sx-space-danger" onClick={() => setSure(value => !value)}>
            {sure ? 'Press Again' : 'Disconnect'}
          </button>
        </span>
      </div>
      <button type="button" className="sx-connect-ai sx-pressable sx-space-add" onClick={connect}>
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
          <button type="button" className="sx-connect-action sx-pressable" onClick={() => setUndone(value => !value)}>
            <Undo2 size={15} strokeWidth={2} aria-hidden="true" />
            {undone ? 'Redo' : 'Undo'}
          </button>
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
        <h2 className="sx-space-label sx-space-label-top">These Are the Course Components</h2>
        <p className="sx-space-lead sx-space-lead-small">Your AI makes every lesson from these. Each one checks the answer and says why.</p>
        <ul className="sx-space-components">
          {COMPONENT_LINES.map(([name, line]) => (
            <li key={name}>
              <span className="sx-space-kind">{name}</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
