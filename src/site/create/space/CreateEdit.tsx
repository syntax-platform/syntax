// TRIAL, never merged: Edit, the bare-bones course editor inside Syntax Create. A list of every page on
// the left, the chosen page as one sheet you click to change, like a document. Nothing is saved: the
// changes live until Syntax Create closes. "Show a Live Change" plays what an AI's edit would look like.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, Play, Sparkles } from 'lucide-react'
import type { SiteCourse } from '../../courses/types'
import { Key } from '../../ui/key'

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

type Input = Record<string, unknown>
interface Choice { id: string; label: string }
interface Pair { id: string; left: string; right: string }
interface Mistake { entry?: string; say?: string }

const LIVE_TEXT = ' Put your hand on a speaker and you feel the same shake.'

export function CreateEdit({ course, aiName, start, back }: { course: SiteCourse; aiName: string; start: string | null; back: () => void }) {
  const pages = useMemo(
    () =>
      course.lessons.flatMap((lesson, lessonIndex) =>
        (lesson.pages ?? []).map((page, pageIndex) => ({
          key: `${lesson.id}/${page.id}`,
          lessonIndex,
          lessonName: lesson.name,
          pageIndex,
          kind: page.kind,
          input: page.input as Input,
        })),
      ),
    [course],
  )
  const [at, setAt] = useState(() => pages.find(item => start && item.key.startsWith(`${start}/`))?.key ?? pages[0]?.key ?? '')
  const [edits, setEdits] = useState<Record<string, Input>>({})
  const [live, setLive] = useState<{ key: string; field: string; text: string } | null>(null)
  const page = pages.find(item => item.key === at) ?? pages[0]
  const input = page ? { ...page.input, ...edits[page.key] } : {}
  const sheet = useRef<HTMLDivElement>(null)

  const change = (field: string, value: unknown) => {
    if (!page) return
    setEdits(all => ({ ...all, [page.key]: { ...all[page.key], [field]: value } }))
  }

  // The live change: the AI's words arrive a few letters at a time, marked with its name.
  useEffect(() => {
    if (!live) return
    if (live.text.length >= LIVE_TEXT.length) {
      const done = window.setTimeout(() => setLive(null), 1600)
      return () => window.clearTimeout(done)
    }
    const step = window.setTimeout(() => setLive({ ...live, text: LIVE_TEXT.slice(0, live.text.length + 3) }), 45)
    return () => window.clearTimeout(step)
  }, [live])

  const showLive = () => {
    const target = pages.find(item => typeof item.input.why === 'string') ?? pages[0]
    if (!target) return
    setAt(target.key)
    setLive({ key: target.key, field: 'why', text: '' })
    sheet.current?.scrollIntoView({ block: 'nearest' })
  }
  // When the live change ends, it becomes part of the page.
  const lastLive = useRef(live)
  useEffect(() => {
    const was = lastLive.current
    lastLive.current = live
    if (was && !live) {
      const target = pages.find(item => item.key === was.key)
      if (!target) return
      const base = String({ ...target.input, ...edits[target.key] }[was.field] ?? '')
      setEdits(all => ({ ...all, [was.key]: { ...all[was.key], [was.field]: base + LIVE_TEXT } }))
    }
  }, [live, pages, edits])

  if (!page) return null
  const liveHere = live && live.key === page.key ? live : null

  return (
    <div className="sx-edit">
      <div className="sx-edit-top">
        <Key tone="quiet" size="small" width="words" onClick={back}>
          <ArrowLeft aria-hidden="true" />
          {course.name}
        </Key>
        <span className="sx-edit-saved" role="status">
          <Check size={15} strokeWidth={2.4} aria-hidden="true" />
          {Object.keys(edits).length ? 'Changes kept' : 'No changes yet'}
        </span>
        <span className="sx-edit-top-keys">
          <Key tone="quiet" size="small" width="words" onClick={showLive} disabled={Boolean(live)}>
            <Sparkles aria-hidden="true" />
            Show a Live Change
          </Key>
          <Key size="small" width="words">
            <Play aria-hidden="true" />
            Play This Page
          </Key>
        </span>
      </div>

      <div className="sx-edit-cols">
        <nav className="sx-edit-outline" aria-label="Every page">
          {course.lessons.map((lesson, lessonIndex) => (
            <section key={lesson.id}>
              <h3 className="sx-edit-lesson">
                <span>Lesson {lessonIndex + 1}</span>
                {lesson.name}
              </h3>
              <ol>
                {pages
                  .filter(item => item.lessonIndex === lessonIndex)
                  .map(item => {
                    const words = String({ ...item.input, ...edits[item.key] }.title ?? { ...item.input, ...edits[item.key] }.prompt ?? '')
                    return (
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
                            <span className="sx-edit-row-text">{words}</span>
                          </span>
                          {live?.key === item.key && <span className="sx-edit-row-live">{aiName}</span>}
                        </button>
                      </li>
                    )
                  })}
              </ol>
            </section>
          ))}
        </nav>

        <div className="sx-edit-canvas">
          <article ref={sheet} className="sx-edit-sheet" aria-label={`Page ${page.pageIndex + 1} of lesson ${page.lessonIndex + 1}`}>
            <div className="sx-edit-sheet-head">
              <span className="sx-space-kind">{KIND_NAMES[page.kind] ?? page.kind}</span>
              <span className="sx-edit-where">
                Lesson {page.lessonIndex + 1}, Page {page.pageIndex + 1}
              </span>
            </div>
            <PageFields kind={page.kind} input={input} change={change} live={liveHere} aiName={aiName} />
          </article>
          <p className="sx-edit-note">
            Click any words to change them. When {aiName} changes this course, you see each change arrive here as it
            happens.
          </p>
        </div>
      </div>
    </div>
  )
}

function PageFields({
  kind,
  input,
  change,
  live,
  aiName,
}: {
  kind: string
  input: Input
  change: (field: string, value: unknown) => void
  live: { field: string; text: string } | null
  aiName: string
}) {
  const text = (field: string, label: string, big = false) =>
    typeof input[field] === 'string' ? (
      <Field
        key={field}
        label={label}
        value={input[field] as string}
        big={big}
        onChange={value => change(field, value)}
        live={live?.field === field ? live.text : null}
        aiName={aiName}
      />
    ) : null

  const choices = (Array.isArray(input.choices) ? input.choices : []) as Choice[]
  const answers = new Set(
    kind === 'choose-many' ? ((input.answers as string[] | undefined) ?? []) : [String(input.answer ?? '')],
  )
  const setChoice = (index: number, label: string) =>
    change('choices', choices.map((choice, i) => (i === index ? { ...choice, label } : choice)))
  const markRight = (id: string) => {
    if (kind === 'choose-many') {
      const next = new Set(answers)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      change('answers', [...next])
    } else change('answer', id)
  }

  return (
    <>
      {text('title', 'Title', true)}
      {text('prompt', 'Question', true)}
      {text('body', 'Words')}

      {choices.length > 0 && (
        <div className="sx-edit-group">
          <span className="sx-edit-label">Answers</span>
          <ul className="sx-edit-list">
            {choices.map((choice, index) => {
              const right = answers.has(choice.id)
              return (
                <li key={choice.id} className={right ? 'sx-edit-choice is-right' : 'sx-edit-choice'}>
                  <button
                    type="button"
                    className={kind === 'choose-many' ? 'sx-edit-mark is-square' : 'sx-edit-mark'}
                    aria-pressed={right}
                    aria-label={right ? `${choice.label} is right` : `Make ${choice.label} right`}
                    onClick={() => markRight(choice.id)}
                  >
                    {right && <Check size={13} strokeWidth={3} aria-hidden="true" />}
                  </button>
                  <Editable value={choice.label} onChange={value => setChoice(index, value)} label={`Answer ${index + 1}`} />
                </li>
              )
            })}
          </ul>
          <span className="sx-edit-hint">Press the circle to choose the right {kind === 'choose-many' ? 'answers' : 'answer'}.</span>
        </div>
      )}

      {Array.isArray(input.items) && (
        <div className="sx-edit-group">
          <span className="sx-edit-label">Steps, in the right order</span>
          <ol className="sx-edit-list">
            {(input.items as Choice[]).map((item, index) => (
              <li key={item.id} className="sx-edit-choice">
                <span className="sx-edit-mark is-num">{index + 1}</span>
                <Editable
                  value={item.label}
                  label={`Step ${index + 1}`}
                  onChange={value => change('items', (input.items as Choice[]).map((it, i) => (i === index ? { ...it, label: value } : it)))}
                />
              </li>
            ))}
          </ol>
        </div>
      )}

      {Array.isArray(input.pairs) && (
        <div className="sx-edit-group">
          <span className="sx-edit-label">Pairs</span>
          <ul className="sx-edit-list">
            {(input.pairs as Pair[]).map((pair, index) => (
              <li key={pair.id} className="sx-edit-pair">
                <Editable
                  value={pair.left}
                  label={`Pair ${index + 1}, left`}
                  onChange={value => change('pairs', (input.pairs as Pair[]).map((it, i) => (i === index ? { ...it, left: value } : it)))}
                />
                <span className="sx-edit-join" aria-hidden="true" />
                <Editable
                  value={pair.right}
                  label={`Pair ${index + 1}, right`}
                  onChange={value => change('pairs', (input.pairs as Pair[]).map((it, i) => (i === index ? { ...it, right: value } : it)))}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {typeof input.line === 'string' && (
        <div className="sx-edit-group">
          <span className="sx-edit-label">The line to finish</span>
          <code className="sx-edit-code">{input.line}</code>
          {Array.isArray(input.tiles) && (
            <span className="sx-edit-tiles">
              {(input.tiles as string[]).map((tile, index) => (
                <span key={index} className="sx-edit-tile">
                  {tile}
                </span>
              ))}
            </span>
          )}
        </div>
      )}

      {typeof input.sameAs === 'string' && (
        <div className="sx-edit-group">
          <span className="sx-edit-label">The right answer</span>
          <Editable value={input.sameAs} onChange={value => change('sameAs', value)} label="The right answer" />
        </div>
      )}

      {kind === 'plot' && (
        <div className="sx-edit-group">
          <span className="sx-edit-label">The graph</span>
          <span className="sx-edit-hint">
            {String((input.x as { label?: string } | undefined)?.label ?? 'Across')} against{' '}
            {String((input.y as { label?: string } | undefined)?.label ?? 'up')}. Ask {aiName} to change the graph itself.
          </span>
        </div>
      )}

      {Array.isArray(input.mistakes) && (input.mistakes as Mistake[]).some(item => item.say) && (
        <div className="sx-edit-group">
          <span className="sx-edit-label">When a learner gets it wrong</span>
          <ul className="sx-edit-list">
            {(input.mistakes as Mistake[]).map((item, index) => (
              <li key={index} className="sx-edit-mistake">
                {item.entry && <span className="sx-edit-tile">{item.entry}</span>}
                <Editable
                  value={item.say ?? ''}
                  label={`What Syntax says for mistake ${index + 1}`}
                  onChange={value => change('mistakes', (input.mistakes as Mistake[]).map((it, i) => (i === index ? { ...it, say: value } : it)))}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {text('why', 'Why it is right')}
      {text('whyRight', 'Why it is right')}
      {text('hint', 'Hint')}
    </>
  )
}

function Field({
  label,
  value,
  big,
  onChange,
  live,
  aiName,
}: {
  label: string
  value: string
  big: boolean
  onChange: (value: string) => void
  live: string | null
  aiName: string
}) {
  return (
    <div className="sx-edit-group">
      <span className="sx-edit-label">{label}</span>
      {live !== null ? (
        <p className={big ? 'sx-edit-text is-big is-live' : 'sx-edit-text is-live'} aria-live="polite">
          {value}
          <span className="sx-edit-arriving">{live}</span>
          <span className="sx-edit-caret" aria-hidden="true">
            <span>{aiName}</span>
          </span>
        </p>
      ) : (
        <Editable value={value} onChange={onChange} label={label} big={big} />
      )}
    </div>
  )
}

/** Words you click to change: plain text at rest, a quiet line under the pointer, a blue line while typing. */
function Editable({ value, onChange, label, big = false }: { value: string; onChange: (value: string) => void; label: string; big?: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null)
  // Only write the words in when they change from outside, so the caret never jumps while typing.
  useEffect(() => {
    if (ref.current && ref.current.textContent !== value && document.activeElement !== ref.current) ref.current.textContent = value
  }, [value])
  return (
    <p
      ref={ref}
      className={big ? 'sx-edit-text is-big' : 'sx-edit-text'}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      spellCheck
      onBlur={event => {
        const next = event.currentTarget.textContent ?? ''
        if (next !== value) onChange(next)
      }}
      onKeyDown={event => {
        // Escape ends the typing only; it must not close Syntax Create around it.
        if (event.key !== 'Escape') return
        event.stopPropagation()
        event.currentTarget.blur()
      }}
    />
  )
}
