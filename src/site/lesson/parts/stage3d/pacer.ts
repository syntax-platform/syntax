// Watches how long the pictures take. When they come too slowly it is drawn with less, one step at a time, and a
// step that did not help is taken back: a phone that saves its battery shows 30 a second whatever is drawn.
const [SLOW, SETTLES, LOOKS] = [20, 12, 30]
/** How sharp a picture is, against what the screen can show, and how large the map of its shadows. */
export const SHARP = [[1, 2048], [0.75, 2048], [0.75, 1024], [0.55, 1024]] as const
/** How the last picture of this visit was drawn best, so that the next one begins there. */
let best = 0
export const bestSharp = () => best

export function pacer(sharpen: (level: number) => void) {
  let [level, last, count] = [best, 0, 0]
  let took: number[] = []
  let before: number | null = null
  let done = false
  const go = (to: number) => { level = best = to; took = []; count = 0; sharpen(to) }
  return {
    /** The pictures begin again after a rest, which is not a slow picture. */
    rests() { last = 0; took = []; count = 0 },
    frame(time: number) {
      if (done) return
      if (last && ++count > SETTLES) took.push(time - last)
      last = time
      if (took.length < LOOKS) return
      const usual = took.sort((a, b) => a - b)[LOOKS >> 1]!
      if (before !== null && usual > before * 0.88) { done = true; return go(level - 1) }
      if (usual > SLOW && level < SHARP.length - 1) { before = usual; return go(level + 1) }
      before = null
      took = []
    },
  }
}
