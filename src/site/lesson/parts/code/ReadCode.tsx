import type { ReadCodeInput } from '@syntax-platform/course'
import { Rich } from '../core/Rich'
import { CodeView } from './CodeView'

export function ReadCodePage({ input }: { input: ReadCodeInput }) {
  return (
    <div className="sx-code-page" data-testid="page-read-code">
      {input.title || input.body ? (
        <div className="sx-page-text">
          {input.title ? <h2 className="sx-page-title"><Rich text={input.title} /></h2> : null}
          {input.body ? <p><Rich text={input.body} /></p> : null}
        </div>
      ) : null}
      <CodeView code={input.code} language={input.language} notes={input.notes} opened pageKeys />
    </div>
  )
}
