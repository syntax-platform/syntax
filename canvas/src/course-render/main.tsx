/* The Syntax course renderer, as it runs inside a course frame (shared/coursePages.ts).

   It draws the page whose JSON sits in <script id="syntax-page-data"> into a shadow root on
   <div id="syntax-page">. The frame runtime morphs the frame's DOM to the frame's HTML on every
   update and would wipe anything drawn into the light DOM; it never walks a shadow root. When the
   page changes, the morph replaces the JSON script's text, and a MutationObserver here draws the
   new page in place, so an AI's change shows at once and the page keeps its local state.

   This is the first, plain renderer: it proves the path. The page kinds' real designs come with
   the course and player redesign (plan/design/foundation.md, F6). */
import { StrictMode, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { COURSE_PAGE_DATA_ID, COURSE_PAGE_ROOT_ID, type CoursePageData } from '../../shared/coursePages.ts'
import { PAGE_CSS } from './styles.ts'

type Read = { ok: true; page: CoursePageData; text: string } | { ok: false; reason: string; text: string }

function readPage(): Read {
  const text = document.getElementById(COURSE_PAGE_DATA_ID)?.textContent ?? ''
  try {
    const value = JSON.parse(text) as Partial<CoursePageData>
    if (typeof value?.id !== 'string' || typeof value?.kind !== 'string') {
      return { ok: false, reason: 'This page has no id or kind.', text }
    }
    return { ok: true, page: { id: value.id, kind: value.kind, input: value.input }, text }
  } catch {
    return { ok: false, reason: 'This page’s data does not parse.', text }
  }
}

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
const str = (value: unknown): string => (typeof value === 'string' ? value : '')

function TextPage({ input }: { input: unknown }) {
  const { title, body } = record(input)
  return (
    <article className="page">
      {str(title) && <h1>{str(title)}</h1>}
      <p className="body">{str(body)}</p>
    </article>
  )
}

function ChooseOnePage({ input }: { input: unknown }) {
  const { prompt, choices, answer, why } = record(input)
  const list = Array.isArray(choices) ? choices.map(record) : []
  const [picked, setPicked] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const right = checked && picked === str(answer)
  return (
    <article className="page">
      <p className="prompt">{str(prompt)}</p>
      <div className="choices" role="radiogroup" aria-label="Choices">
        {list.map((choice) => (
          <button
            key={str(choice.id)}
            type="button"
            role="radio"
            aria-checked={picked === str(choice.id)}
            className="choice"
            onClick={() => {
              setPicked(str(choice.id))
              setChecked(false)
            }}
          >
            {str(choice.label)}
          </button>
        ))}
      </div>
      {checked && (
        <p className={right ? 'verdict right' : 'verdict wrong'} role="status">
          {right ? str(why) || 'Right.' : 'Not quite. Try another.'}
        </p>
      )}
      <button type="button" className="primary" disabled={!picked} onClick={() => setChecked(true)}>
        Check
      </button>
    </article>
  )
}

function OtherPage({ page }: { page: CoursePageData }) {
  const { prompt, graph } = record(page.input)
  return (
    <article className="page">
      <p className="kind">{page.kind}</p>
      {str(prompt) && <p className="prompt">{str(prompt)}</p>}
      {str(graph) && <p className="body">Graph: {str(graph)}</p>}
      <p className="note">This kind is drawn in Syntax. Its Canvas view comes with the page redesign.</p>
    </article>
  )
}

function Page({ read }: { read: Read }) {
  if (!read.ok) {
    return (
      <article className="page">
        <p className="verdict wrong" role="alert">
          {read.reason}
        </p>
      </article>
    )
  }
  const { page } = read
  /* a new page id is a new page: its local state starts over */
  if (page.kind === 'text') return <TextPage key={page.id} input={page.input} />
  if (page.kind === 'choose-one') return <ChooseOnePage key={page.id + read.text} input={page.input} />
  return <OtherPage key={page.id} page={page} />
}

function mount(): void {
  const host = document.getElementById(COURSE_PAGE_ROOT_ID)
  if (!host) {
    console.error('[course-render] the frame has no #' + COURSE_PAGE_ROOT_ID)
    return
  }
  const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = PAGE_CSS
  const container = document.createElement('div')
  container.className = 'root'
  shadow.replaceChildren(style, container)
  const root: Root = createRoot(container)
  let last = ''
  const draw = () => {
    const read = readPage()
    if (read.text === last) return
    last = read.text
    root.render(
      <StrictMode>
        <Page read={read} />
      </StrictMode>,
    )
  }
  draw()
  new MutationObserver(draw).observe(document.body, { childList: true, subtree: true, characterData: true })
}

mount()
