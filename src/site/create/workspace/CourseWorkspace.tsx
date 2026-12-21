// TRIAL (trial/step6-workspace): one course's workspace, the chat card's full screen grown up.
// The page is big and in the middle; its neighbours wait at the sides; words are changed where they stand.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Globe, ListTree, Lock, Play, Sparkles, Check } from 'lucide-react'
import type { CourseDoc } from '@syntax-platform/course'
import { CourseArtboard } from '../aiWindow/CourseArtboard'
import type { CardPage } from '../aiWindow/mcpBridge'
import { ARTBOARD_W } from '../aiWindow/cardHelpers'
import { Key } from '../../ui/key'
import { Sheet } from '../../ui/sheet'
import { usePhone } from '../../ui/useMedia'
import { listMadeCourses, readMadeCourseDoc, type MadeCourse } from '../space/createClient'
import '../aiWindow/aiWindow.css'
import './workspace.css'

export function CourseWorkspacePage() {
  const [course, setCourse] = useState<MadeCourse | null>(null)
  const [doc, setDoc] = useState<CourseDoc | null>(null)
  useEffect(() => {
    void listMadeCourses().then(async list => {
      if (!list.ok) return
      const pick = list.value[0]
      if (!pick) return
      setCourse(pick)
      const read = await readMadeCourseDoc(pick)
      if (read.ok) setDoc(read.value)
    })
  }, [])
  if (!course || !doc) return <div className="sx-ws" data-testid="ws-loading" />
  return <CourseWorkspace course={course} doc={doc} />
}

function CourseWorkspace({ course, doc }: { course: MadeCourse; doc: CourseDoc }) {
  const phone = usePhone()
  const pages: CardPage[] = useMemo(
    () => doc.lessons.flatMap(lesson => lesson.pages.map(page => ({ lessonId: lesson.id, lessonName: lesson.name, page, revealStage: 3 as const }))),
    [doc],
  )
  const start = Number(new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('page') ?? '1') - 1
  const [at, setAt] = useState(Math.max(0, Math.min(pages.length - 1, start)))
  const [outlineOpen, setOutlineOpen] = useState(!phone)
  const [editing, setEditing] = useState<HTMLElement | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [stageW, setStageW] = useState(800)

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setStageW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editing) return
      if (e.key === 'ArrowRight') setAt(i => Math.min(pages.length - 1, i + 1))
      if (e.key === 'ArrowLeft') setAt(i => Math.max(0, i - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, pages.length])

  // The page as big as the room allows: on a desk about 1.3 times the card's page, on a phone the full width.
  const scale = phone ? (stageW - 24) / ARTBOARD_W : Math.min(1.3, (stageW - 360) / ARTBOARD_W)
  const step = ARTBOARD_W * scale + (phone ? 16 : 56)

  // Words change where they stand: press a line of text on the page and it is open to type into.
  const onPagePointer = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    if (target.closest('button, input, textarea, [role=slider]')) return
    const text = target.closest('p, h1, h2, h3, li, .sx-page-prompt, [class*=prompt], [class*=stem]') as HTMLElement | null
    if (!text || !text.textContent?.trim()) return
    editing?.removeAttribute('contenteditable')
    text.setAttribute('contenteditable', 'true')
    text.classList.add('sx-ws-editing')
    text.focus()
    setEditing(text)
  }
  const doneEditing = () => {
    editing?.removeAttribute('contenteditable')
    editing?.classList.remove('sx-ws-editing')
    setEditing(null)
  }

  const current = pages[at]!
  const lessonIndex = doc.lessons.findIndex(l => l.id === current.lessonId)

  const outline = (
    <nav className="sx-ws-outline" aria-label="Pages">
      {doc.lessons.map((lesson, li) => (
        <div key={lesson.id} className="sx-ws-lesson">
          <div className="sx-ws-lesson-name">
            <span className="sx-ws-lesson-n">Lesson {li + 1}</span>
            {lesson.name}
          </div>
          <ol className="sx-ws-pages">
            {lesson.pages.map(page => {
              const index = pages.findIndex(p => p.page.id === page.id)
              return (
                <li key={page.id}>
                  <button
                    type="button"
                    className="sx-ws-page-link"
                    aria-current={index === at ? 'page' : undefined}
                    onClick={() => {
                      setAt(index)
                      if (phone) setOutlineOpen(false)
                    }}
                  >
                    <span className="sx-ws-page-n">{String(index + 1).padStart(2, '0')}</span>
                    <span className="sx-ws-page-task">{page.task || page.kind}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
      ))}
    </nav>
  )

  return (
    <div className="sx-ws" data-testid="ws">
      <header className="sx-ws-head">
        <button type="button" className="sx-icon-btn sx-ws-back" aria-label="Back to the course">
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="sx-icon-btn sx-ws-outline-btn"
          aria-label="Pages"
          aria-expanded={outlineOpen}
          onClick={() => setOutlineOpen(o => !o)}
        >
          <ListTree size={18} strokeWidth={2} aria-hidden="true" />
        </button>
        <div className="sx-ws-title">
          <span className="sx-ws-name">{doc.name}</span>
          {!phone && (
            <span className="sx-ws-standing">
              {course.listed ? <Globe size={13} aria-hidden="true" /> : <Lock size={13} aria-hidden="true" />}
              {course.listed ? 'Published' : 'Only You'}
            </span>
          )}
        </div>
        <div className="sx-ws-head-end">
          {!phone && (
            <Key tone="quiet" size="small" width="words">
              <Play size={15} strokeWidth={2.2} aria-hidden="true" />
              Play
            </Key>
          )}
          <Key size="small" width="words">
            <Globe size={15} strokeWidth={2} aria-hidden="true" />
            Publish
          </Key>
        </div>
      </header>

      <div className="sx-ws-body" data-outline={!phone && outlineOpen ? 'open' : undefined}>
        {!phone && outlineOpen && <aside className="sx-ws-side">{outline}</aside>}

        <main className="sx-ws-stage" ref={stageRef}>
          <div className="sx-ws-where">
            Lesson {lessonIndex + 1} · {current.lessonName}
          </div>
          <div className="sx-ws-track">
            {pages.map((item, i) => {
              const d = i - at
              if (Math.abs(d) > 2) return null
              const near = d === 0
              return (
                <div
                  key={item.page.id}
                  className={`sx-ws-slot${near ? ' is-here' : ''}`}
                  style={{
                    transform: `translateX(calc(-50% + ${d * step}px)) scale(${near ? scale : scale * 0.86})`,
                    opacity: near ? 1 : 0.42,
                  }}
                  onClickCapture={e => {
                    if (!near) {
                      e.stopPropagation()
                      e.preventDefault()
                      setAt(i)
                    }
                  }}
                  onClick={near ? onPagePointer : undefined}
                >
                  <CourseArtboard
                    item={item}
                    pageNumber={i + 1}
                    isBuilding={false}
                    isSelected={near}
                    isProblem={false}
                    isSolved={false}
                    aiLabel={course.aiName ?? 'Claude'}
                    editMode={false}
                    panMode={false}
                    onSaveOverride={() => {}}
                    onSolved={() => {}}
                    onFocusBoard={() => {}}
                  />
                </div>
              )
            })}
          </div>

          {editing && (
            <div className="sx-ws-edit-bar" role="toolbar" aria-label="Editing words">
              <span className="sx-ws-edit-words">Editing Words</span>
              <button type="button" className="sx-ws-edit-ask">
                <Sparkles size={14} aria-hidden="true" /> Ask Claude
              </button>
              <button type="button" className="sx-ws-edit-done" onClick={doneEditing}>
                <Check size={14} strokeWidth={2.4} aria-hidden="true" /> Done
              </button>
            </div>
          )}

          <div className="sx-ws-stepper">
            <button type="button" className="sx-icon-btn" aria-label="Page before" disabled={at === 0} onClick={() => setAt(i => i - 1)}>
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button type="button" className="sx-ws-count" onClick={() => setOutlineOpen(true)}>
              {at + 1} <span>of {pages.length}</span>
            </button>
            <button type="button" className="sx-icon-btn" aria-label="Page after" disabled={at === pages.length - 1} onClick={() => setAt(i => i + 1)}>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </main>
      </div>

      {phone && (
        <Sheet open={outlineOpen} onClose={() => setOutlineOpen(false)} title={doc.name}>
          {outline}
        </Sheet>
      )}
    </div>
  )
}
