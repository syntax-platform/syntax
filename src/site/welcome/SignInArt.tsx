import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { animatePixels } from '../pixelCards/pixelClock'
import { PixelStage } from '../pixelCards/stage'
import { usePrefersReducedMotion } from '../ui/useMedia'
import './signInArt.css'
import { ART_PX, renderSignInScene, SIGN_IN_SCENES, type SignInScene } from './signInScenes'

/** How long each picture stays before the next fades in, and the moment a still picture stands at. */
const STAY_MS = 8000
const FADE_MS = 900
const STILL_AT = 1.4

type Box = { w: number; h: number }

/**
 * The pictures beside the sign-in form (plan/design/sign-in-art.md): one at a time, the next fading in every eight
 * seconds or at a press. Only the one shown, and the one fading out, are drawn. With less motion asked for, nothing
 * moves by itself, and a press still shows the next. `bare` is the pictures alone, as Home stands on them.
 */
export function SignInArt({ dark, bare = false }: { dark: boolean; bare?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<Box | null>(null)
  const [shown, setShown] = useState(0)
  const [leaving, setLeaving] = useState<number | null>(null)
  const reduced = usePrefersReducedMotion()

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  const next = useCallback(() => {
    setShown(at => {
      setLeaving(at)
      return (at + 1) % SIGN_IN_SCENES.length
    })
  }, [])

  useEffect(() => {
    if (leaving === null) return
    const done = window.setTimeout(() => setLeaving(null), FADE_MS)
    return () => window.clearTimeout(done)
  }, [leaving, shown])

  useEffect(() => {
    if (reduced) return
    let timer = 0
    const wait = () => {
      timer = window.setTimeout(() => (document.hidden ? wait() : next()), STAY_MS)
    }
    wait()
    return () => window.clearTimeout(timer)
  }, [shown, reduced, next])

  return (
    <div ref={ref} className="sx-wel-art" data-testid="sign-in-art" data-shown={SIGN_IN_SCENES[shown]!.id}>
      {box &&
        SIGN_IN_SCENES.map((scene, i) => (
          <ArtLayer
            key={scene.id}
            scene={scene}
            box={box}
            dark={dark}
            bare={bare}
            shown={i === shown}
            live={(i === shown || i === leaving) && !reduced}
          />
        ))}
      {!bare && <button type="button" className="sx-wel-art-next" aria-label="Show the Next Picture" data-testid="sign-in-art-next" onClick={next}>
        <span className="sx-wel-art-dots" aria-hidden="true">
          {SIGN_IN_SCENES.map((scene, i) => (
            <span key={scene.id} data-on={i === shown || undefined} />
          ))}
        </span>
      </button>}
    </div>
  )
}

function ArtLayer({ scene, box, dark, bare, shown, live }: { scene: SignInScene; box: Box; dark: boolean; bare: boolean; shown: boolean; live: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const w = Math.ceil(box.w / ART_PX)
  const h = Math.ceil(box.h / ART_PX)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const stage = new PixelStage(w, h)
    const image = ctx.createImageData(w, h)
    const paint = (sec: number) => {
      renderSignInScene(stage, scene.id, sec, dark)
      stage.blit(ctx, image)
    }
    paint(STILL_AT)
    return live ? animatePixels(canvas, paint, true, STILL_AT) : undefined
  }, [scene.id, dark, live, w, h])

  return (
    <div className="sx-wel-art-layer" data-on={shown || undefined} aria-hidden={!shown || undefined}>
      <canvas ref={canvasRef} width={w} height={h} className="sx-pixels" style={{ width: w * ART_PX, height: h * ART_PX }} aria-hidden="true" />
      {!bare && <p className="sx-wel-art-words">
        <strong>{scene.title}</strong>
        {scene.line}
      </p>}
    </div>
  )
}
