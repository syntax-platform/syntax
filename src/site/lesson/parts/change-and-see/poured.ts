// Which ball lies in which place of the bowl, from one moment to the next. A new one goes on top. Where one is taken out
// the nearest ball over it comes down into the hole, and so on up, so only what lies over it moves.
import type { Spot } from './pile'

export interface Ball { id: number; kind: number }
export interface Poured {
  /** The ball in each place, from the bottom up. */
  lying: readonly Ball[]
  /** Those that came in just now, in turn, and those on their way out with the place they left. */
  came: readonly number[]
  gone: readonly (Ball & { from: number })[]
  next: number
}

/** Mixed as evenly as the numbers allow, and the same each time. */
export function pour(counts: readonly number[]): Poured {
  const all = counts.reduce((sum, many) => sum + many, 0)
  const put = counts.map(() => 0)
  const lying = Array.from({ length: all }, (_, id) => {
    const short = counts.map((many, i) => (put[i]! < many ? ((id + 1) * many) / all - put[i]! : -Infinity))
    const kind = short.indexOf(Math.max(...short))
    put[kind]! += 1
    return { id, kind }
  })
  return { lying, came: [], gone: [], next: all }
}

export function change(before: Poured, counts: readonly number[], spots: readonly Spot[]): Poured {
  const lying = [...before.lying]
  const gone: (Ball & { from: number })[] = []
  counts.forEach((many, kind) => {
    for (let over = lying.filter(ball => ball.kind === kind).length - many; over > 0; over -= 1) {
      let hole = lying.map(ball => ball.kind).lastIndexOf(kind)
      gone.push({ ...lying[hole]!, from: hole })
      while (hole < lying.length - 1) {
        let near = hole + 1
        for (let i = near + 1; i < lying.length; i += 1) if (apart(spots, i, hole) < apart(spots, near, hole)) near = i
        lying[hole] = lying[near]!
        hole = near
      }
      lying.pop()
    }
  })
  let next = before.next
  const came: number[] = []
  counts.forEach((many, kind) => {
    for (let short = many - lying.filter(ball => ball.kind === kind).length; short > 0; short -= 1) {
      came.push(next)
      lying.push({ id: next, kind })
      next += 1
    }
  })
  return { lying, came, gone, next }
}
const apart = (spots: readonly Spot[], a: number, b: number) => Math.hypot(spots[a]!.x - spots[b]!.x, spots[a]!.y - spots[b]!.y)
