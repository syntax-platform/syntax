import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { logInfo, logWarn } from '../../core/log'
import { usePageVisible } from '../../frame/pageVisibility'
import { Sema } from '../Sema'
import { MOVES, finishMove, hopMove, turnMove, type Move } from './moves'
import type { LightSide, SemaScene } from './scene'

/**
 * Sema in 3D. The drawing code (three.js) loads only when this is shown. Where WebGL is missing, or the person asked
 * for less motion, today's pixel Sema stands in at the same size, and every move below does nothing.
 */

export type Sema3DOneOff =
  | 'appear' | 'wake' | 'leave' | 'wave' | 'talk' | 'nod' | 'curious' | 'unsure' | 'celebrate' | 'bounce' | 'spin' | 'flip' | 'twirl'
export type Sema3DLoop = 'idle' | 'think' | 'sleepy'
export type SemaTurnAxis = 'yaw' | 'pitch' | 'roll'

export interface Sema3DHandle {
  play(move: Sema3DOneOff): void
  /** Hops sideways by this many CSS pixels and stays there. */
  hop(dxPx: number): void
  /** The course finish: the props and Sema's move together. Random turn unless one is given. */
  finish(axis?: SemaTurnAxis): void
  /** Back to rest in the middle, props gone. */
  reset(): void
}

export interface Sema3DProps {
  /** The drawing area, in CSS pixels. */
  width: number
  height: number
  /** Sema's height in CSS pixels (top of the head to the ground). */
  semaHeight: number
  /** Where the ground sits, as a fraction of the height from the bottom. */
  ground?: number
  loop?: Sema3DLoop
  /** Where Sema looks, -1 to 1 across and down. */
  lookAt?: { x: number; y: number } | null
  light?: LightSide
  /** Called at a move's named moment (the finish calls `reveal` at its launch). */
  onCue?: (move: string, cue: string) => void
  /** Called once with what is drawing: 3d, or the 2d stand-in and why. */
  onMode?: (mode: '3d' | '2d-no-webgl' | '2d-reduced-motion' | '2d-failed') => void
  className?: string
}

function canUseWebGL(): boolean {
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function readDark(): boolean {
  return typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark'
}

const LOOPS: Record<Sema3DLoop, Move> = { idle: MOVES.idle, think: MOVES.think, sleepy: MOVES.sleepy }

function oneOff(name: Sema3DOneOff): Move {
  if (name === 'spin') return turnMove('yaw')
  if (name === 'flip') return turnMove('pitch')
  if (name === 'twirl') return turnMove('roll')
  return MOVES[name]
}

export const Sema3D = forwardRef<Sema3DHandle, Sema3DProps>(function Sema3D(
  { width, height, semaHeight, ground = 0.08, loop = 'idle', lookAt = null, light = 'left', onCue, onMode, className },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const hostRef = useRef<HTMLDivElement | null>(null)
  const sceneRef = useRef<SemaScene | null>(null)
  const pending = useRef<((scene: SemaScene) => void)[]>([])
  const [reduced, setReduced] = useState(prefersReducedMotion)
  const [webgl] = useState(canUseWebGL)
  const [failed, setFailed] = useState(false)
  const [inView, setInView] = useState(true)
  const pageVisible = usePageVisible()
  const onCueRef = useRef(onCue)
  onCueRef.current = onCue
  const onModeRef = useRef(onMode)
  onModeRef.current = onMode
  const sizeRef = useRef({ width, height, semaHeight, ground })
  sizeRef.current = { width, height, semaHeight, ground }

  const mode = reduced ? '2d-reduced-motion' : !webgl ? '2d-no-webgl' : failed ? '2d-failed' : '3d'

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    onModeRef.current?.(mode)
    if (mode !== '3d') logInfo('sema', 'sema3d-fallback', 'Showing the pixel Sema in place of the 3D one', { reason: mode })
  }, [mode])

  // Load the drawing code and build the scene once, for as long as 3D is in use.
  useEffect(() => {
    if (mode !== '3d') return
    const canvas = canvasRef.current
    if (!canvas) return
    let cancelled = false
    let scene: SemaScene | null = null
    import('./scene')
      .then(({ SemaScene }) => {
        if (cancelled) return
        const s = sizeRef.current
        scene = new SemaScene(canvas, { ...s, dark: readDark() })
        scene.player.onCue = (move, cue) => onCueRef.current?.(move, cue)
        sceneRef.current = scene
        for (const run of pending.current.splice(0)) run(scene)
        scene.frame(0)
      })
      .catch((error: unknown) => {
        logWarn('sema', 'sema3d-load-failed', 'The 3D Sema could not start; showing the pixel Sema', {
          error: error instanceof Error ? error.message : String(error),
        })
        if (!cancelled) setFailed(true)
      })
    const lost = (event: Event) => {
      event.preventDefault()
      logWarn('sema', 'sema3d-context-lost', 'The 3D Sema lost its drawing context; showing the pixel Sema')
      setFailed(true)
    }
    canvas.addEventListener('webglcontextlost', lost)
    return () => {
      cancelled = true
      canvas.removeEventListener('webglcontextlost', lost)
      sceneRef.current = null
      scene?.dispose()
    }
  }, [mode])

  useEffect(() => {
    sceneRef.current?.resize(width, height, semaHeight, ground)
  }, [width, height, semaHeight, ground])

  useEffect(() => {
    const scene = sceneRef.current
    const apply = (s: SemaScene) => s.player.setBase(LOOPS[loop])
    if (scene) apply(scene)
    else pending.current.push(apply)
  }, [loop])

  useEffect(() => {
    const apply = (s: SemaScene) => s.setLight(light)
    if (sceneRef.current) apply(sceneRef.current)
    else pending.current.push(apply)
  }, [light])

  useEffect(() => {
    const apply = (s: SemaScene) => s.player.lookAt(lookAt?.x ?? 0, lookAt?.y ?? 0)
    if (sceneRef.current) apply(sceneRef.current)
    else pending.current.push(apply)
  }, [lookAt?.x, lookAt?.y])

  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return
    const obs = new MutationObserver(() => sceneRef.current?.setDark(readDark()))
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    const el = hostRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(entries => setInView(entries[0]?.isIntersecting ?? true), { rootMargin: '64px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Draw only while on screen and the tab is visible. Time stands still while paused, so nothing jumps on return.
  const running = mode === '3d' && inView && pageVisible
  useEffect(() => {
    if (!running) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const scene = sceneRef.current
      if (scene) scene.frame((now - last) / 1000)
      last = now
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [running])

  useImperativeHandle(ref, () => {
    const withScene = (run: (scene: SemaScene) => void) => {
      if (mode !== '3d') return
      if (sceneRef.current) run(sceneRef.current)
      else pending.current.push(run)
    }
    return {
      play: name => withScene(s => s.player.play(oneOff(name))),
      hop: dxPx => withScene(s => s.player.play(hopMove(dxPx / s.pxPerUnit))),
      finish: axis => withScene(s => {
        const pick: SemaTurnAxis = axis ?? (['yaw', 'pitch', 'roll'] as const)[Math.floor(Math.random() * 3)]!
        s.player.reset()
        s.finish.start()
        s.player.play(finishMove(pick))
      }),
      reset: () => withScene(s => {
        s.player.reset()
        s.finish.stop()
      }),
    }
  }, [mode])

  if (mode !== '3d') {
    const size = Math.round(semaHeight / 1.28)
    return (
      <div ref={hostRef} className={className} style={{ width, height, position: 'relative' }} data-sema3d-mode={mode}>
        <div style={{ position: 'absolute', left: '50%', bottom: `${ground * 100}%`, transform: 'translateX(-50%)' }}>
          <Sema size={size} state="idle" expression="happy" animationPaused={reduced} decorative />
        </div>
      </div>
    )
  }
  return (
    <div ref={hostRef} className={className} style={{ width, height, position: 'relative' }} data-sema3d-mode={mode}>
      <canvas ref={canvasRef} style={{ width, height, display: 'block' }} aria-hidden="true" />
    </div>
  )
})
