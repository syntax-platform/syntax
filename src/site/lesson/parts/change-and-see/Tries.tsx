// Trying a chance out for real: 20 goes at a press. The chance stays where it is and the count does not, which is the
// one thing about luck a sentence cannot show.
import { useState } from 'react'
import { TRIES } from '@syntax-platform/course'

export function Tries({ chance, onTry }: { chance: number; onTry(): void }) {
  const [rounds, setRounds] = useState<boolean[][]>([])
  const last = rounds.at(-1)
  const came = (tries: boolean[]) => tries.filter(Boolean).length
  const all = rounds.flat()
  const total = `${came(all)} of ${all.length} in all, ${Math.round((came(all) / all.length) * 100)}%`
  return (
    <div className="sx-see-tries">
      <span className="sx-see-dots" key={rounds.length} aria-hidden="true">
        {Array.from({ length: TRIES }, (_, i) => <i key={i} data-came={last?.[i]} style={{ animationDelay: `${i * 30}ms` }} />)}
      </span>
      <p className="sx-see-came" aria-live="polite">
        {last ? <span key={rounds.length}><b>{came(last)} of {TRIES}</b>{rounds.length > 1 ? <small>{total}</small> : null}</span> : null}
      </p>
      <button type="button" className="sx-key-tile sx-see-try" onClick={() => {
        onTry()
        setRounds([...rounds, Array.from({ length: TRIES }, () => Math.random() < chance)])
      }}>Try It {TRIES} Times</button>
    </div>
  )
}
