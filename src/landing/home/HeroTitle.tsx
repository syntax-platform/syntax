// The headline, "Learn ___ by doing it.", whose middle word follows the planet at the front of the
// orbit, in that planet's colour. Screen readers hear the whole sentence once, never the changes.
import type { CSSProperties } from 'react'
import { resolveCategory } from '../../site/ui/planet'
import { SUBJECTS } from './subjects'

export const HERO_TITLE = `Learn ${SUBJECTS.map(s => s.word)
  .slice(0, -1)
  .join(', ')} and ${SUBJECTS.at(-1)!.word} by doing it.`

export function HeroTitle({ shown }: { shown: number }) {
  return (
    <h1 id="hero-title" className="lp-h1 lp-hero-title" aria-label={HERO_TITLE}>
      <span aria-hidden="true">Learn </span>
      <span className="lp-word-slot" aria-hidden="true">
        {SUBJECTS.map((s, i) => {
          const colors = resolveCategory(s.category).colors
          const state = i === shown ? 'now' : i < shown ? 'past' : 'next'
          return (
            <span
              key={s.category}
              className="lp-word"
              data-state={state}
              style={{ '--lp-word-ink': colors.dark, '--lp-word-mark': colors.mid } as CSSProperties}
            >
              {s.word}
            </span>
          )
        })}
      </span>
      <br aria-hidden="true" />
      <span className="lp-hero-title-blue" aria-hidden="true">
        by doing it.
      </span>
    </h1>
  )
}
