// The words of a workspace. On a computer the task has a window of its own over the code, and the explaining one beside
// it. On a phone both are one: the explaining scrolls, and under it the task stands still.
import { memo, useMemo, useRef, useImperativeHandle, type ReactNode, type Ref } from 'react'
import { readTeach, type TeachBlock } from '@syntax-platform/course/parts/workspace/teach'
import type { WorkLanguage } from '@syntax-platform/course/languages'
import { Rich } from '../../core/Rich'
import { CodeView } from '../CodeView'

const PLAIN = new Set(['text', 'txt', 'plain', 'plaintext', 'output', 'console', 'shell-output'])

function Block({ block, language }: { block: TeachBlock; language: WorkLanguage }) {
  if (block.type === 'heading') return <h3><Rich text={block.text} /></h3>
  // Output and plain text are shown as they are, in the panel's own look, and never coloured as code.
  if (block.type === 'code' && block.tag && PLAIN.has(block.tag)) return <pre className="sx-lesson-output">{block.code}</pre>
  if (block.type === 'code') return <CodeView code={block.code} language={language} />
  if (block.type === 'words') return <p><Rich text={block.text} /></p>
  const List = block.ordered ? 'ol' : 'ul'
  return <List>{block.items.map((item, i) => <li key={i}><Rich text={item} /></li>)}</List>
}

interface WordsProps { title: string; teach: string; language: WorkLanguage }
interface TaskProps { task: string; language: WorkLanguage; ref?: Ref<HTMLElement>; className?: string }

// Both are scrolled with the arrow keys once they have the focus.
export const Words = memo(function Words({ title, teach, language }: WordsProps) {
  const words = useMemo(() => readTeach(teach), [teach])
  return (
    <div className="sx-work-words" tabIndex={0} role="group" aria-label="What to Know">
      <h2 className="sx-page-title"><Rich text={title} /></h2>
      {words.map((block, i) => <Block key={i} block={block} language={language} />)}
    </div>
  )
})

export const Task = memo(function Task({ task, language, ref, className = '' }: TaskProps) {
  const asked = useMemo(() => readTeach(task), [task])
  return (
    <section ref={ref} className={`sx-work-task ${className}`} aria-label="Your Task" data-testid="work-task" tabIndex={0}>
      <h3>Your Task</h3>
      {asked.map((block, i) => <Block key={i} block={block} language={language} />)}
    </section>
  )
})

export function Teach({ title, teach, task, language, ref, foot }: WordsProps & { task: string; ref?: Ref<{ showTask(): void }>; foot?: ReactNode }) {
  const box = useRef<HTMLElement>(null)
  // On a low phone the task is the last thing in the words, not a part of its own.
  useImperativeHandle(ref, () => ({ showTask: () => box.current?.scrollIntoView?.({ block: 'nearest' }) }), [])
  return (
    <section className="sx-work-teach sx-work-window" aria-label="Task">
      <Words title={title} teach={teach} language={language} />
      <Task ref={box} task={task} language={language} />
      {foot ? <div className="sx-work-open">{foot}</div> : null}
    </section>
  )
}
