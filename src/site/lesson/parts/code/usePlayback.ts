// The clock of a program that is shown running: which of its frames is on the screen, and when the next one comes.
import { useCallback, useEffect, useRef, useState } from 'react'
import { beatsOf, type Replay } from './replay'

export function usePlayback() {
  /** The frame that is seen: the line that has just run. At the number of frames all is over and no line is lit. */
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const clock = useRef(0)
  const stopped = useRef<(() => void) | null>(null)
  const gone = useRef(false)

  const stop = useCallback(() => {
    cancelAnimationFrame(clock.current)
    stopped.current?.()
    stopped.current = null
  }, [])
  useEffect(() => { gone.current = false; return () => { gone.current = true; stop() } }, [stop])

  /** Done when the program has come to its end, or something else was asked for before that. */
  const play = useCallback((replay: Replay) => new Promise<void>(done => {
    stop()
    const beats = beatsOf(replay)
    const last = replay.frames.length
    if (!last) { setAt(last); done(); return }
    stopped.current = done
    setAt(0)
    setPlaying(true)
    const began = performance.now()
    let shown = 0
    const step = () => {
      const now = performance.now() - began
      while (shown < last && beats[shown + 1]! <= now) shown += 1
      setAt(shown)
      if (shown < last) { clock.current = requestAnimationFrame(step); return }
      setPlaying(false)
      stopped.current = null
      done()
    }
    clock.current = requestAnimationFrame(step)
  }), [stop])

  return { at, setAt, playing, play, gone }
}
