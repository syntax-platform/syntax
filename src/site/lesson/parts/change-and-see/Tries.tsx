// Trying a chance out for real: 20 goes at a press. The chance stays where it is and the count does not, which is the
// one thing about luck a sentence cannot show.
import { useState } from 'react'
import { TRIES } from '@syntax-platform/course'

/** The goes so far. Another chance is another game, so its count starts again. */
export function useTries(chance: number | null) {
  const [game, setGame] = useState<{ chance: number | null; rounds: boolean[][] }>({ chance, rounds: [] })
  const rounds = game.chance === chance ? game.rounds : []
  return {
    rounds,
    go: () => setGame({ chance, rounds: [...rounds, Array.from({ length: TRIES }, () => Math.random() < (chance ?? 0))] }),
  }
}

export function Tries({ rounds }: { rounds: boolean[][] }) {
  const last = rounds.at(-1)
  const came = (tries: boolean[]) => tries.filter(Boolean).length
  const all = rounds.flat()
  return (
    <div className="sx-see-thing sx-see-tries">
      <div className="sx-see-box">
        <span className="sx-see-dots" key={rounds.length} aria-hidden="true">
          {Array.from({ length: TRIES }, (_, i) => <i key={i} data-came={last?.[i]} style={{ animationDelay: `${i * 30}ms` }} />)}
        </span>
      </div>
      <p className="sx-see-foot sx-see-came" aria-live="polite">
        {last ? <b key={rounds.length} className="sx-see-value">{came(last)} of {TRIES}</b> : null}
        {rounds.length > 1 ? <span className="sx-see-name">{came(all)} of {all.length} in all, {Math.round((came(all) / all.length) * 100)}%</span> : null}
      </p>
    </div>
  )
}
