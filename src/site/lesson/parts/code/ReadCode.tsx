import type { ReadCodeInput } from '@syntax-platform/course'
import { useContext } from 'react'
import { Above, Facts } from '../core/Question'
import { Rich } from '../core/Rich'
import { CodeView } from './CodeView'

export function ReadCodePage({ input }: { input: ReadCodeInput }) {
  const { words } = useContext(Above)
  return (
    <div className="sx-code-page" data-testid="page-read-code">
      {input.title || input.body || words ? (
        <div className="sx-page-text">
          {input.title ? <h2 className="sx-page-title"><Rich text={input.title} /></h2> : null}
          {input.body ? <p><Rich text={input.body} /></p> : null}
          <Facts text={words} />
        </div>
      ) : null}
      <CodeView code={input.code} language={input.language} notes={input.notes} opened pageKeys />
    </div>
  )
}
