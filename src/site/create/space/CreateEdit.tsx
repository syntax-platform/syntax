// Direct words editor inside Syntax Create: every page on the left, the chosen page as a clean sheet
// you edit directly on the right, saving straight through createClient.
import { useMemo, useState } from 'react'
import { ArrowLeft, Check, Play } from 'lucide-react'
import type { CourseDoc } from '@syntax-platform/course'
import { Button } from '../../ui/action'
import { Key } from '../../ui/key'
import { notify } from '../../notice/notify'
import { saveCourseWords, type MadeCourse } from './createClient'

export const KIND_NAMES: Record<string, string> = {
  text: 'Read',
  'choose-one': 'Choose One',
  'choose-many': 'Choose Many',
  keypad: 'Keypad',
  plot: 'Graph',
  'match-pairs': 'Match Pairs',
  'put-in-order': 'Put in Order',
  'build-from-tiles': 'Build From Tiles',
}

type PageInput = Record<string, unknown>

interface Choice {
  id: string
  label: string
}

interface Pair {
  id: string
  left: string
  right: string
}

export function CreateEdit({
  course,
  doc,
  startKey,
  onSaved,
  onOpen,
  onBack,
}: {
  course: MadeCourse
  doc: CourseDoc
  startKey: string | null
  onSaved: (next: MadeCourse) => void
  onOpen: () => void
  onBack: () => void
}) {
  const [workingDoc, setWorkingDoc] = useState<CourseDoc>(doc)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  const pages = useMemo(
    () =>
      workingDoc.lessons.flatMap((lesson, lessonIndex) =>
        (lesson.pages ?? []).map((page, pageIndex) => ({
          key: `${lesson.id}/${page.id}`,
          lessonId: lesson.id,
          lessonIndex,
          lessonName: lesson.name,
          pageId: page.id,
          pageIndex,
          kind: page.kind,
          task: page.task ?? '',
          input: (page.input ?? {}) as PageInput,
        })),
      ),
    [workingDoc],
  )

  const [at, setAt] = useState(() => {
    if (startKey) {
      const exact = pages.find(item => item.key === startKey || item.key.startsWith(`${startKey}/`))
      if (exact) return exact.key
    }
    return pages[0]?.key ?? ''
  })

  const page = pages.find(item => item.key === at) ?? pages[0]

  function updateField(field: string, value: unknown) {
    if (!page) return
    setDirty(true)
    setWorkingDoc(current => ({
      ...current,
      lessons: current.lessons.map(lesson =>
        lesson.id !== page.lessonId
          ? lesson
          : {
              ...lesson,
              pages: lesson.pages.map(item =>
                item.id !== page.pageId
                  ? item
                  : { ...item, input: { ...(item.input as PageInput), [field]: value } },
              ),
            },
      ),
    }))
  }

  async function saveNow() {
    setSaving(true)
    const reply = await saveCourseWords(course, workingDoc)
    setSaving(false)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    setDirty(false)
    onSaved(reply.value)
    notify('Changes saved.', { tone: 'success', source: 'create' })
  }

  if (!page) {
    return (
      <div className="sx-edit">
        <div className="sx-edit-top">
          <Button variant="outline" className="sx-back-bubble" onClick={onBack}>
            <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
            <span className="sx-back-bubble-label">{course.name}</span>
          </Button>
        </div>
        <p className="sx-space-lead">This course has no pages yet.</p>
      </div>
    )
  }

  const input = page.input
  const choices = Array.isArray(input.choices) ? (input.choices as Choice[]) : []
  const pairs = Array.isArray(input.pairs) ? (input.pairs as Pair[]) : []

  return (
    <div className="sx-edit" data-testid="create-edit">
      <div className="sx-edit-top">
        <Button variant="outline" className="sx-back-bubble" onClick={onBack} data-testid="create-edit-back">
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          <span className="sx-back-bubble-label">{course.name}</span>
        </Button>
        <span className="sx-edit-saved" role="status">
          <Check size={15} strokeWidth={2.4} aria-hidden="true" />
          {dirty ? 'Unsaved changes' : 'All changes saved'}
        </span>
        <span className="sx-edit-top-keys">
          <Button variant="outline" disabled={!dirty || saving} onClick={() => void saveNow()} data-testid="create-edit-save">
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
          <Key size="small" width="words" onClick={onOpen}>
            <Play size={15} strokeWidth={2.2} aria-hidden="true" />
            Open
          </Key>
        </span>
      </div>

      <div className="sx-edit-cols">
        <nav className="sx-edit-outline" aria-label="Every page">
          {workingDoc.lessons.map((lesson, lessonIndex) => (
            <section key={lesson.id}>
              <h3 className="sx-edit-lesson">
                <span>Lesson {lessonIndex + 1}</span>
                {lesson.name}
              </h3>
              <ol>
                {pages
                  .filter(item => item.lessonId === lesson.id)
                  .map(item => (
                    <li key={item.key}>
                      <button
                        type="button"
                        className="sx-edit-row"
                        aria-current={item.key === page.key ? 'page' : undefined}
                        onClick={() => setAt(item.key)}
                      >
                        <span className="sx-edit-row-num">{item.pageIndex + 1}</span>
                        <span className="sx-edit-row-words">
                          <span className="sx-edit-row-kind">{KIND_NAMES[item.kind] ?? item.kind}</span>
                          <span className="sx-edit-row-preview">{previewLine(item.input, item.task)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
              </ol>
            </section>
          ))}
        </nav>

        <div className="sx-edit-canvas">
          <div className="sx-edit-sheet">
            <div className="sx-edit-sheet-head">
              <span className="sx-edit-where">
                Lesson {page.lessonIndex + 1} · Page {page.pageIndex + 1} · {KIND_NAMES[page.kind] ?? page.kind}
              </span>
            </div>

            {typeof input.title === 'string' && (
              <label className="sx-edit-group">
                <span className="sx-edit-label">Title</span>
                <input
                  type="text"
                  className="sx-edit-input is-big"
                  value={input.title}
                  onChange={event => updateField('title', event.target.value)}
                />
              </label>
            )}

            {typeof input.prompt === 'string' && (
              <label className="sx-edit-group">
                <span className="sx-edit-label">Question</span>
                <textarea
                  className="sx-edit-input is-big"
                  rows={2}
                  value={input.prompt}
                  onChange={event => updateField('prompt', event.target.value)}
                />
              </label>
            )}

            {typeof input.body === 'string' && (
              <label className="sx-edit-group">
                <span className="sx-edit-label">Words</span>
                <textarea
                  className="sx-edit-input"
                  rows={5}
                  value={input.body}
                  onChange={event => updateField('body', event.target.value)}
                />
              </label>
            )}

            {choices.length > 0 && (
              <div className="sx-edit-group">
                <span className="sx-edit-label">Choices</span>
                <ul className="sx-edit-list">
                  {choices.map((choice, idx) => (
                    <li key={choice.id || idx} className="sx-edit-choice-row">
                      <input
                        type="text"
                        className="sx-edit-input"
                        value={choice.label}
                        aria-label={`Choice ${idx + 1}`}
                        onChange={event => {
                          const next = choices.map((c, i) => (i === idx ? { ...c, label: event.target.value } : c))
                          updateField('choices', next)
                        }}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {pairs.length > 0 && (
              <div className="sx-edit-group">
                <span className="sx-edit-label">Pairs</span>
                <ul className="sx-edit-list">
                  {pairs.map((pair, idx) => (
                    <li key={pair.id || idx} className="sx-edit-pair">
                      <input
                        type="text"
                        className="sx-edit-input"
                        value={pair.left}
                        aria-label={`Pair ${idx + 1} left`}
                        onChange={event => {
                          const next = pairs.map((p, i) => (i === idx ? { ...p, left: event.target.value } : p))
                          updateField('pairs', next)
                        }}
                      />
                      <span className="sx-edit-join" aria-hidden="true" />
                      <input
                        type="text"
                        className="sx-edit-input"
                        value={pair.right}
                        aria-label={`Pair ${idx + 1} right`}
                        onChange={event => {
                          const next = pairs.map((p, i) => (i === idx ? { ...p, right: event.target.value } : p))
                          updateField('pairs', next)
                        }}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {typeof input.why === 'string' && (
              <label className="sx-edit-group">
                <span className="sx-edit-label">Why the Answer Works</span>
                <textarea
                  className="sx-edit-input"
                  rows={3}
                  value={input.why}
                  onChange={event => updateField('why', event.target.value)}
                />
              </label>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export function previewLine(input: PageInput, fallback = ''): string {
  for (const key of ['prompt', 'title', 'body', 'why']) {
    const value = input[key]
    if (typeof value === 'string' && value.trim()) {
      const clean = value.trim().replace(/\s+/g, ' ')
      return clean.length > 90 ? `${clean.slice(0, 87)}...` : clean
    }
  }
  return fallback || 'Interactive page'
}
