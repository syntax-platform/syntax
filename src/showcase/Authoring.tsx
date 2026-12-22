// How an AI writes a component: the page as it is typed, its fields, and the advice the AI is given.
import { useId, useState, type ReactNode } from 'react'
import { Check, ChevronDown, Copy } from 'lucide-react'
import type { KindDeclaration } from '@syntax-platform/course'
import { copyText } from '../site/core/copyText'
import { CapsuleControl } from '../site/ui/tabs'
import { fieldsOf, tidyJson } from './exhibits'

type View = 'json' | 'fields' | 'advice'

/** Names, words and numbers each in their own ink. */
function Json({ text }: { text: string }) {
  const parts: ReactNode[] = []
  let at = 0
  for (const found of text.matchAll(/("(?:[^"\\]|\\.)*")(\s*:)?|-?\b\d+(?:\.\d+)?\b|\b(?:true|false|null)\b/g)) {
    parts.push(text.slice(at, found.index))
    const look = found[2] ? 'name' : found[1] ? 'text' : 'number'
    parts.push(<span key={found.index} data-ink={look}>{found[1] ?? found[0]}</span>, found[2] ?? '')
    at = found.index + found[0].length
  }
  return <pre className="sx-show-json" tabIndex={0}><code>{parts}{text.slice(at)}</code></pre>
}

export function Authoring({ page, declaration, name }: { page: unknown; declaration?: KindDeclaration; name: string }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<View>('json')
  const [copied, setCopied] = useState(false)
  const text = open ? tidyJson(page) : ''
  const fields = open && declaration ? fieldsOf(declaration) : []
  const copy = async () => {
    if ((await copyText(text, 'showcase')) === 'failed') return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }
  return (
    <div className="sx-show-author" data-open={open || undefined}>
      <button type="button" className="sx-show-author-toggle" aria-expanded={open} aria-controls={id} aria-label={`How an AI writes ${name}`} onClick={() => setOpen(now => !now)}>
        How an AI Writes It
        <ChevronDown aria-hidden="true" size={18} />
      </button>
      {open ? (
        <div id={id} className="sx-show-author-body">
          <div className="sx-show-author-bar">
            {declaration ? (
              <CapsuleControl<View>
                ariaLabel={`How an AI writes ${name}`}
                size="small"
                value={view}
                onChange={setView}
                choices={[{ value: 'json', label: 'Page' }, { value: 'fields', label: 'Fields' }, { value: 'advice', label: 'Advice' }]}
              />
            ) : <span className="sx-show-author-word">Page</span>}
            {view === 'json' ? (
              <button type="button" className="sx-show-copy" onClick={copy}>
                {copied ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
                <span role="status">{copied ? 'Copied' : 'Copy'}</span>
              </button>
            ) : null}
          </div>
          {view === 'json' ? <Json text={text} /> : null}
          {view === 'fields' ? (
            <dl className="sx-show-fields">
              {fields.map(field => (
                <div key={field.name} data-inner={field.name.includes('.') || undefined}>
                  <dt>{field.name.split('.').pop()}{field.needed ? null : <span>Optional</span>}</dt>
                  <dd><b>{field.shape}</b>{field.about ? <> {field.about}</> : null}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {view === 'advice' ? <ul className="sx-show-advice">{declaration?.advice.map(line => <li key={line}>{line}</li>)}</ul> : null}
        </div>
      ) : null}
    </div>
  )
}
