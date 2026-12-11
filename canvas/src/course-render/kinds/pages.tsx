/* Every page kind the course core defines (courseKinds() in @syntax-platform/course/parts), drawn
   as the Syntax website draws it for a learner, inside the lesson surface of its course player.

   The pieces come from the website, copied into kinds/site/ (each file names its source): the
   text and choose-one pages of src/site/course/pages.tsx, the question parts of partPages.tsx and
   the designed graphs of src/site/lesson/LessonMotion.tsx. They are copied, not imported, because
   Canvas builds on its own (its Docker image holds only canvas/).

   Author mode: a choice can be picked and a part can be worked, but the main button never checks,
   so the answer is never shown, and nothing is sent anywhere. */
import { useState, type CSSProperties, type ReactNode } from 'react'
import type { CoursePageData } from '../../../shared/coursePages.ts'
import { LessonMotion } from './site/lesson/LessonMotion'
import { buildFromTilesPart } from './site/lesson/parts/build-from-tiles'
import { dark, light } from './site/lesson/parts/core/tokens'
import type { Part } from './site/lesson/parts/core/view'
import { keypadPart } from './site/lesson/parts/keypad'
import { Player } from './site/lesson/parts/player/Player'
import './site/theme/tokens.css'
import './site/course/pages.css'
import './site/lesson/lessonShell.css'
import './site/lesson/parts/core/base.css'
import './site/lesson/parts/player/player.css'
import './site/lesson/parts/build-from-tiles/tiles.css'
import './site/lesson/parts/keypad/keypad.css'
import 'katex/dist/katex.min.css'
import '@fontsource-variable/plus-jakarta-sans/wght.css'

export type Read = { ok: true; page: CoursePageData; text: string } | { ok: false; reason: string; text: string }
type Theme = 'light' | 'dark'

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
const str = (value: unknown): string => (typeof value === 'string' ? value : '')

/* From src/site/course/pages.tsx: TextPage */
function TextPage({ input }: { input: unknown }) {
  const { title, body } = record(input)
  return (
    <div className="sx-page-text" data-testid="page-text">
      {str(title) ? <h2 className="sx-page-title">{str(title)}</h2> : null}
      {str(body)
        .split(/\n{2,}/)
        .map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
    </div>
  )
}

/* From src/site/course/pages.tsx: ChooseOnePage, with the shell's answer state held here */
function ChooseOnePage({ input, onPick }: { input: unknown; onPick(): void }) {
  const { prompt, choices } = record(input)
  const list = Array.isArray(choices) ? choices.map(record) : []
  const [selected, setSelected] = useState<string | null>(null)
  return (
    <div className="sx-page-choose" data-testid="page-choose-one">
      <p className="sx-page-prompt">{str(prompt)}</p>
      <div className="sx-page-choices" role="radiogroup" aria-label={str(prompt)}>
        {list.map((choice) => {
          const id = str(choice.id)
          const chosen = selected === id
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={chosen}
              className="sx-page-choice"
              data-state={chosen ? 'chosen' : undefined}
              data-testid={`page-choice-${id}`}
              onClick={() => {
                setSelected(id)
                onPick()
              }}
            >
              {str(choice.label)}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// eslint-disable-next-line typescript/no-explicit-any -- parts are generic over their own input and state
type AnyPart = Part<any, any>

/* From src/site/course/partPages.tsx: the page kinds the core declares as parts */
const PART_VIEWS: Readonly<Record<string, AnyPart>> = {
  keypad: keypadPart as AnyPart,
  'build-from-tiles': buildFromTilesPart as AnyPart,
}

function themeOf(theme: Theme): CSSProperties {
  const tokens = theme === 'dark' ? dark : light
  return Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`--${name}`, value])) as CSSProperties
}

/* From src/site/course/partPages.tsx: PartPage, without the shell's driver */
function PartPage({
  page,
  part,
  theme,
  onReading,
}: {
  page: CoursePageData
  part: AnyPart
  theme: Theme
  onReading(canCheck: boolean): void
}) {
  return (
    <div className="sx sx-page-part" style={themeOf(theme)} data-testid={`page-${page.kind}`}>
      <Player
        part={part}
        input={page.input as never}
        id={page.id}
        bar={false}
        onChange={(reading) => onReading(reading.canCheck)}
      />
    </div>
  )
}

function GraphPage({ input }: { input: unknown }) {
  return (
    <div className="sx-remake-lesson-stage" data-testid="page-graph">
      <LessonMotion lessonId={str(record(input).graph) || null} />
    </div>
  )
}

/** The pages a learner only reads or explores: their button is Continue, not Check. */
const READ_ONLY = new Set(['text', 'graph'])

function body(page: CoursePageData, theme: Theme, setCanCheck: (value: boolean) => void): ReactNode {
  if (page.kind === 'text') return <TextPage input={page.input} />
  if (page.kind === 'choose-one') return <ChooseOnePage input={page.input} onPick={() => setCanCheck(true)} />
  if (page.kind === 'graph') return <GraphPage input={page.input} />
  const part = PART_VIEWS[page.kind]
  if (part) return <PartPage page={page} part={part} theme={theme} onReading={setCanCheck} />
  return (
    <p className="sx-page-note is-retry" role="status" data-testid="page-unknown">
      This page is a "{page.kind}" page. Canvas has no preview for this kind yet.
    </p>
  )
}

/** One page inside the lesson surface, with the footer button as the learner sees it. */
function Surface({ page, theme }: { page: CoursePageData; theme: Theme }) {
  const [canCheck, setCanCheck] = useState(false)
  const reads = READ_ONLY.has(page.kind)
  const label = reads ? 'Continue' : 'Check'
  return (
    <section className="sx-lesson-shell sx-course-preview" aria-label="Page preview">
      <div className="sx-lesson-surface">
        <div className="sx-lesson-surface-inner">
          <div className="sx-lesson-page">
            <div className="sx-lesson-content">
              <div className="sx-lesson-page-body" data-testid="lesson-page" data-kind={page.kind}>
                {body(page, theme, setCanCheck)}
              </div>
            </div>
          </div>
          <footer className="sx-lesson-footer" data-evaluation="unsubmitted">
            <div className="sx-lesson-footer-buttons">
              {/* the author's preview: the button looks as it would, and does nothing */}
              <button
                type="button"
                className="sx-lesson-action"
                data-label={label}
                disabled={!reads && !canCheck}
                title="Preview only: this button does nothing here."
              >
                <span>{label}</span>
              </button>
            </div>
          </footer>
        </div>
      </div>
    </section>
  )
}

export function CoursePage({ read, theme }: { read: Read; theme: Theme }) {
  if (!read.ok) {
    return (
      <section className="sx-lesson-shell sx-course-preview">
        <p className="sx-page-note is-retry" role="alert">
          {read.reason}
        </p>
      </section>
    )
  }
  /* new data is a new page: its local state starts over */
  return <Surface key={read.text} page={read.page} theme={theme} />
}
