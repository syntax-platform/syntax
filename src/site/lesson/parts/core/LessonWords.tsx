// Lesson words, drawn as markdown and set in Syntax's own type. Fenced code uses the same panel as every other program.
import { Children, createContext, useContext, type ReactNode } from 'react'
import Markdown from 'react-markdown'
import remarkLessonGfm from './remarkLessonGfm'
import type { CodeLanguage } from '@syntax-platform/course/parts/core/code'
import { CodeView } from '../code/CodeView'
import { CLOSES, Rich } from './Rich'
import { Steps } from './Steps'
import { heldParts, holdMarks, languageOf, lessonSource, STEPS } from './lessonMarkdown'
import './lesson-words.css'

const Marks = createContext<readonly string[]>([])

function Held({ text }: { text: string }) {
  const marks = useContext(Marks)
  const parts = heldParts(text)
  // What closes maths is drawn with it, or Safari may start the next line with a full stop.
  const closes = (i: number) => {
    const [before, part] = [parts[i - 1], parts[i]]
    return typeof before === 'object' && typeof part === 'string' ? CLOSES.exec(part)?.[0] ?? '' : ''
  }
  return parts.map((part, i) => (
    typeof part === 'string' ? <Rich key={i} text={part.slice(closes(i).length)} /> : <Rich key={i} text={(marks[part.mark] ?? '') + closes(i + 1)} />
  ))
}

function words(children: ReactNode): ReactNode {
  return Children.map(children, child => (typeof child === 'string' || typeof child === 'number' ? <Held text={String(child)} /> : child))
}

function languageFrom(className: string | undefined): string | undefined {
  return /(?:^|\s)language-([^\s]+)/.exec(className ?? '')?.[1]
}

function Code({ className, children }: { className?: string; children?: ReactNode }) {
  const text = String(children ?? '').replace(/\n$/, '')
  const tag = languageFrom(className)
  if (tag === STEPS) return <Steps text={text} />
  if (tag === 'output' || tag === 'text' || (!tag && String(children).endsWith('\n'))) {
    return <pre className="sx-lesson-output">{text}</pre>
  }
  if (tag || text.includes('\n')) return <CodeView code={text} language={languageOf(tag) as CodeLanguage} />
  return <code className="sx-code" data-short={text.length <= 24 || undefined}>{text}</code>
}

const PLUGINS = [remarkLessonGfm]

export function LessonWords({ text, facts }: { text: string; facts?: boolean }) {
  const ready = holdMarks(lessonSource(text))
  if (!ready.text.trim()) return null
  return (
    <Marks.Provider value={ready.marks}>
      <div className={facts ? 'sx-lesson-words sx-page-facts' : 'sx-lesson-words'}>
        <Markdown
          remarkPlugins={PLUGINS}
          components={{
            p: ({ children }) => <p>{words(children)}</p>,
            h1: ({ children }) => <h3 className="sx-lesson-heading">{words(children)}</h3>,
            h2: ({ children }) => <h3 className="sx-lesson-heading">{words(children)}</h3>,
            h3: ({ children }) => <h3 className="sx-lesson-heading">{words(children)}</h3>,
            h4: ({ children }) => <h4 className="sx-lesson-heading">{words(children)}</h4>,
            h5: ({ children }) => <h4 className="sx-lesson-heading">{words(children)}</h4>,
            h6: ({ children }) => <h4 className="sx-lesson-heading">{words(children)}</h4>,
            ul: ({ children }) => <ul>{children}</ul>,
            ol: ({ children }) => <ol>{children}</ol>,
            li: ({ children }) => <li>{words(children)}</li>,
            blockquote: ({ children }) => <blockquote>{children}</blockquote>,
            strong: ({ children }) => <strong>{words(children)}</strong>,
            em: ({ children }) => <em>{words(children)}</em>,
            del: ({ children }) => <del>{words(children)}</del>,
            a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer noopener">{words(children)}</a>,
            img: ({ alt }) => (alt ? <span className="sx-lesson-missing">{alt}</span> : null),
            hr: () => <hr />,
            pre: ({ children }) => <>{children}</>,
            code: Code,
            table: ({ children }) => <div className="sx-lesson-table"><table>{children}</table></div>,
            th: ({ children }) => <th>{words(children)}</th>,
            td: ({ children }) => <td>{words(children)}</td>,
          }}
        >
          {ready.text}
        </Markdown>
      </div>
    </Marks.Provider>
  )
}
