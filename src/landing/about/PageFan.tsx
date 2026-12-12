// "Every page is something you do": three real lesson pages, frozen, fanned out like cards as the
// section comes on screen. Pointing at one lifts it.
import type { CSSProperties } from 'react'
import { buildFromTilesPart } from '../../site/lesson/parts/build-from-tiles'
import { keypadPart } from '../../site/lesson/parts/keypad'
import { Player } from '../../site/lesson/parts/player/Player'
import { dark, light } from '../../site/lesson/parts/core/tokens'
import { useColorMode } from '../../site/core/theme/colorMode'
import { useSeen } from './useMotion'
import { WORKED_QUESTIONS } from './workedQuestions'

const PAGES = [
  { id: 'words', kind: 'tiles', caption: 'Build it from tiles' },
  { id: 'distance', kind: 'keypad', caption: 'Type it on a keypad' },
  { id: 'chart', kind: 'tiles', caption: 'Read it off a chart' },
] as const

export function PageFan() {
  const { resolved } = useColorMode()
  const [ref, seen] = useSeen<HTMLDivElement>(0.3)
  const tokens = resolved === 'dark' ? dark : light
  const vars = Object.fromEntries(Object.entries(tokens).map(([k, v]) => [`--${k}`, v])) as CSSProperties

  return (
    <section className="lp-section lp-fan-section" aria-labelledby="fan-title">
      <div className="lp-section-inner">
        <h2 id="fan-title" className="lp-h2 lp-h2-wide">
          Every page is something you do.
          <span className="lp-h2-quiet"> You build the answer, type it, or read it off a picture, and Syntax tells you why it is right or what to change.</span>
        </h2>
      </div>
      <div className="lp-fan" ref={ref} data-open={seen || undefined}>
        {PAGES.map((page, i) => (
          <figure key={page.id} className="lp-fan-card" style={{ '--i': i - 1 } as CSSProperties}>
            <div className="sx lp-fan-page" style={vars}>
              {page.kind === 'keypad' ? (
                <Player part={keypadPart} input={WORKED_QUESTIONS[page.id] as never} id={`fan-${page.id}`} inert={true} />
              ) : (
                <Player part={buildFromTilesPart} input={WORKED_QUESTIONS[page.id] as never} id={`fan-${page.id}`} inert={true} />
              )}
            </div>
            <figcaption>{page.caption}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
