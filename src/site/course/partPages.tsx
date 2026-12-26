import { useId, type CSSProperties, type ReactNode } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import { useShownTheme } from '../core/theme/colorMode'
import { dark, light } from '../lesson/parts/core/tokens'
import { Question } from '../lesson/parts/core/Question'
import type { Part } from '../lesson/parts/core/view'
import type { PageContext } from './pageTypes'
import '../lesson/parts/core/base.css'
import '../lesson/parts/build-from-tiles/tiles.css'
import '../lesson/parts/keypad/keypad.css'
import 'katex/dist/katex.min.css'

function themeOf(mode: 'light' | 'dark'): CSSProperties {
  const tokens = mode === 'dark' ? dark : light
  return Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`--${name}`, value])) as CSSProperties
}

/** The question parts and figures draw with their own token names. Anything of theirs goes in here. */
export function PartTokens({ className, children, ...rest }: { className?: string; children: ReactNode; 'data-testid'?: string }) {
  const mode = useShownTheme()
  return <div {...rest} className={`sx${className ? ` ${className}` : ''}`} style={themeOf(mode)}>{children}</div>
}

export function PartPage<I extends { prompt: string }, A>(
  { page, part, context }: { page: PageDoc; part: Part<I, A>; context: PageContext },
) {
  const promptId = useId()
  const input = page.input as I
  const { evaluation, value } = context.answer
  const standing = evaluation === 'correct' ? 'right' : evaluation === 'revealed' ? 'shown' :
    evaluation === 'incorrect-retry' ? 'wrong-retry' : 'working'
  const View = part.View
  return (
    <PartTokens className="sx-page-part" data-testid={`page-${page.kind}`}>
      <section className="sx-problem sx-lesson-group" data-standing={standing} data-problem={page.id} aria-labelledby={promptId}>
        <Question id={promptId} text={input.prompt} />
        <div className="sx-part">
          <View input={input} before={page.before} state={(value ?? part.kind.begin(input)) as A} standing={standing}
            act={call => { context.act?.(call); if (page.kind === 'build-from-tiles') context.cue?.('select') }} promptId={promptId} name={`${page.id}-${promptId}`} />
        </div>
      </section>
    </PartTokens>
  )
}
