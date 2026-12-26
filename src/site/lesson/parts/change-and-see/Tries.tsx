// Trying a chance out for real: 20 goes at a press. The chance stays where it is and the count does not, which is the
// one thing about luck a sentence cannot show.
import { useEffect, useRef, useState } from 'react'
import { TRIES } from '@syntax-platform/course'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'

export interface Round {
  tries: readonly boolean[]
  /** The opening of the bowl, from the corner of the row the balls come to. */
  from: { x: number; y: number }
}
/** One ball comes out this long after the other, and is on its way so long: bowl.css has the same two. */
const EACH = 44
const FLIGHT = 300

/** Such as 25%, and ≈ 33% where the share is not a whole number. */
export const shareOf = (some: number, all: number) => { const share = (some * 100) / all; return `${Number.isInteger(share) ? '' : '≈ '}${Math.round(share)}%` }

/** The goes so far. Another chance is another game, so its count starts again. */
export function useTries(chance: number | null, tick?: () => void) {
  const [game, setGame] = useState<{ chance: number | null; rounds: Round[] }>({ chance, rounds: [] })
  const rounds = game.chance === chance ? game.rounds : []
  const ticks = useRef<ReturnType<typeof setTimeout>[]>([])
  const quiet = () => { ticks.current.forEach(clearTimeout); ticks.current = [] }
  useEffect(() => quiet, [chance])
  return {
    rounds,
    go: (page: Element | null) => {
      const bowl = page?.querySelector('.sx-bowl')?.getBoundingClientRect()
      const row = page?.querySelector('.sx-chance-row')?.getBoundingClientRect()
      const from = bowl && row ? { x: bowl.left + bowl.width / 2 - row.left, y: bowl.top + bowl.height * 0.1 - row.top } : { x: 0, y: 0 }
      setGame({ chance, rounds: [...rounds, { tries: Array.from({ length: TRIES }, () => Math.random() < (chance ?? 0)), from }] })
      quiet()
      if (bowl && tick && !prefersReducedMotion()) ticks.current = Array.from({ length: TRIES }, (_, i) => setTimeout(tick, i * EACH + FLIGHT))
    },
  }
}

export function Tries({ rounds }: { rounds: readonly Round[] }) {
  const last = rounds.at(-1)?.tries
  const came = (tries: readonly boolean[]) => tries.filter(Boolean).length
  const all = rounds.flatMap(round => round.tries)
  return (
    <div className="sx-see-thing sx-see-tries">
      <div className="sx-see-box">
        <span className="sx-see-dots" key={rounds.length} aria-hidden="true">
          {Array.from({ length: TRIES }, (_, i) => <i key={i} data-came={last?.[i]} style={{ animationDelay: `${i * 30}ms` }} />)}
        </span>
      </div>
      <p className="sx-see-foot sx-see-came" aria-live="polite">
        {last ? <b key={rounds.length} className="sx-see-value">{came(last)} of {TRIES}</b> : null}
        {rounds.length > 1 ? <span className="sx-see-name">{came(all)} of {all.length} in all, {shareOf(came(all), all.length)}</span> : null}
      </p>
    </div>
  )
}
