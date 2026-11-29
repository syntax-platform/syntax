// A deterministic clock injected into every page before the app runs (trace.mjs).
//
// Playwright's own clock replays its setup in each new page using the real time between
// install() and pauseAt(), so performance.now() starts at a random offset and every animation
// frame shifts. This clock starts at exactly 0 in every page and only moves when the test
// calls window.__parityClock.advance(ms). Timers fire in time order (ties in creation order),
// animation frames fire on fixed 60 Hz boundaries, and after each callback the page's queued
// tasks (React renders and effects) get a fixed number of turns before the next one.
;(() => {
  const FRAME = 1000 / 60
  const WALL_START = Date.parse('2026-01-15T15:00:01Z')
  const YIELD_TURNS = 3
  const RealDate = Date
  const RealChannel = MessageChannel
  let now = 0
  let nextId = 1
  const timers = new Map()

  function FakeDate(...args) {
    if (!new.target) return new RealDate(WALL_START + now).toString()
    return args.length ? new RealDate(...args) : new RealDate(WALL_START + now)
  }
  FakeDate.prototype = RealDate.prototype
  FakeDate.now = () => WALL_START + now
  FakeDate.parse = RealDate.parse
  FakeDate.UTC = RealDate.UTC
  window.Date = FakeDate
  performance.now = () => now

  const call = (fn, args) => (typeof fn === 'function' ? fn(...args) : (0, eval)(String(fn)))
  const add = (kind, fn, at, args = [], every = null) => {
    const id = nextId++
    timers.set(id, { id, kind, fn, at, args, every })
    return id
  }
  const clear = id => { timers.delete(Number(id)) }
  window.setTimeout = (fn, delay = 0, ...args) => add('timeout', fn, now + Math.max(0, Number(delay) || 0), args)
  window.setInterval = (fn, delay = 0, ...args) => {
    const every = Math.max(1, Number(delay) || 0)
    return add('interval', fn, now + every, args, every)
  }
  window.clearTimeout = clear
  window.clearInterval = clear
  window.requestAnimationFrame = fn => {
    const frame = Math.floor(now / FRAME + 1e-9) + 1
    return add('frame', fn, frame * FRAME)
  }
  window.cancelAnimationFrame = clear
  window.requestIdleCallback = fn => add('idle', fn, now + 1, [{ didTimeout: false, timeRemaining: () => 0 }])
  window.cancelIdleCallback = clear

  const turn = () => new Promise(resolve => {
    const channel = new RealChannel()
    channel.port1.onmessage = () => { channel.port1.close(); resolve() }
    channel.port2.postMessage(0)
  })
  const settle = async () => { for (let i = 0; i < YIELD_TURNS; i++) await turn() }

  window.__parityClock = {
    now: () => now,
    async advance(ms) {
      const target = now + ms
      for (;;) {
        let next = null
        for (const t of timers.values()) {
          if (t.at <= target + 1e-9 && (!next || t.at < next.at - 1e-9 || (Math.abs(t.at - next.at) <= 1e-9 && t.id < next.id))) next = t
        }
        if (!next) break
        now = Math.max(now, next.at)
        if (next.every) next.at += next.every
        else timers.delete(next.id)
        try {
          call(next.fn, next.kind === 'frame' ? [next.at] : next.args)
        } catch (error) {
          // Report it as an uncaught page error, without waiting on fake time.
          queueMicrotask(() => { throw error })
        }
        await settle()
      }
      now = target
      await settle()
    },
  }
})()
