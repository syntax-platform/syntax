// What carries the robot up and down beside the page, to the line it reads. Its keys go with it, so it always stands on them.
/** How quickly it gets there, and how much it swings. */
const [QUICK, SWING] = [7.5, 0.82]
/** A shorter way is not worth a move: its hand reaches that far. */
const WORTH = 44

export function liftOf(on: HTMLElement) {
  let [at, v, to] = [0, 0, 0]
  const puts = () => { on.style.transform = at ? `translateY(${(-at).toFixed(2)}px)` : '' }
  return {
    /** How high it is now, and how high it will be. */
    get at() { return at },
    get to() { return to },
    /** Somebody who is about to press its keys finds them where they were. */
    goes(high: number, least = WORTH) { if (Math.abs(high - to) > least && !(high && on.matches(':hover, :focus-within'))) to = high },
    /** There without a move. */
    stands(high: number) { [at, v, to] = [high, 0, high]; puts() },
    /** Goes on by `dt` seconds, and says whether it still moves. */
    step(dt: number): boolean {
      if (at === to && !v) return false
      const own = QUICK * Math.sqrt(1 - SWING * SWING), drag = SWING * QUICK, fade = Math.exp(-drag * dt), far = at - to
      const [cos, sin, b] = [Math.cos(own * dt), Math.sin(own * dt), (v + drag * far) / own]
      v = fade * ((b * own - drag * far) * cos - (far * own + drag * b) * sin)
      at = to + fade * (far * cos + b * sin)
      if (Math.abs(at - to) < 0.2 && Math.abs(v) < 2) { at = to; v = 0 }
      puts()
      return true
    },
  }
}
export type Lift = ReturnType<typeof liftOf>
