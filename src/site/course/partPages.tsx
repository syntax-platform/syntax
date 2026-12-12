import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import { dark, light } from '../lesson/parts/core/tokens'
import { Rich } from '../lesson/parts/core/Rich'
import { FigureView } from '../lesson/parts/core/FigureView'
import type { Part } from '../lesson/parts/core/view'
import type { PageContext } from './pageTypes'
import '../lesson/parts/core/base.css'
import '../lesson/parts/build-from-tiles/tiles.css'
import '../lesson/parts/keypad/keypad.css'
import 'katex/dist/katex.min.css'

function useThemeMode(): 'light' | 'dark' {
  const [mode, setMode] = useState<'light' | 'dark'>(() =>
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  )
  useEffect(() => {
    const root = document.documentElement
    const read = () => setMode(root.dataset.theme === 'dark' ? 'dark' : 'light')
    const observer = new MutationObserver(read)
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])
  return mode
}

function themeOf(mode: 'light' | 'dark'): CSSProperties {
  const tokens = mode === 'dark' ? dark : light
  return Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`--${name}`, value])) as CSSProperties
}

/** The question parts and figures draw with their own token names. Anything of theirs goes in here. */
export function PartTokens({ className, children, ...rest }: { className?: string; children: ReactNode; 'data-testid'?: string }) {
  const mode = useThemeMode()
  return <div {...rest} className={`sx${className ? ` ${className}` : ''}`} style={themeOf(mode)}>{children}</div>
}

export function PartPage<I extends { prompt: string; figure?: import('@syntax-platform/course/parts').Figure }, A>(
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
      <section className="sx-problem" data-standing={standing} data-problem={page.id} aria-labelledby={promptId}>
        <p className="sx-prompt" id={promptId}><Rich text={input.prompt} /></p>
        {input.figure && <FigureView figure={input.figure} />}
        <div className="sx-part">
          <View input={input} state={(value ?? part.kind.begin(input)) as A} standing={standing}
            act={call => context.act?.(call)} promptId={promptId} name={`${page.id}-${promptId}`} />
        </div>
      </section>
    </PartTokens>
  )
}
