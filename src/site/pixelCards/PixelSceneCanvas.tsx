import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { usePageVisible } from '../frame/pageVisibility'
import { usePrefersReducedMotion } from '../ui/useMedia'
import { buildPixelPalette, type SyntaxHue } from './palette'
import { animatePixels, setLooked } from './pixelClock'
import { renderPixelScene, type SceneId } from './scenes'
import { PixelStage, PORTRAIT_H, PORTRAIT_W, STAGE_H, STAGE_W } from './stage'
import './pixels.css'

/** The moment of its loop a picture stands still at: every scene is at its fullest here. */
const STILL_AT = 1.2

/** Every picture's first moment, drawn once however often it is shown. About 28 KB each. */
const firstMoments = new Map<string, ImageData>()

/** Where the light comes from, -1 to 1 each way, or null when nobody is moving it. */
export type PixelLight = { x: number; y: number } | null

export interface PixelSceneCanvasProps {
  scene: SceneId
  hue: SyntaxHue
  dark: boolean
  /** The tall 5:7 picture instead of the 4:3 one. */
  portrait?: boolean
  foil?: boolean
  /** One frame and no more, for small or tucked-away cards. */
  still?: boolean
  /** The card being looked at: it moves at full speed while the others take turns. */
  priority?: boolean
  /** The object alone, on nothing, to stand on a wall drawn around it. */
  bare?: boolean
  /** Read on every frame, so moving the light never renders anything in React. */
  light?: RefObject<PixelLight>
  className?: string
}

/** One of the pixel scenes, alive while it is on screen. */
export function PixelSceneCanvas({ scene, hue, dark, portrait = false, foil = false, still = false, priority = false, bare = false, light, className }: PixelSceneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Being looked at changes only how often it is drawn. Kept out of the drawing's setup, so pointing at a card never
  // sets its picture up again or shows its first frame for a moment.
  const paintRef = useRef<((sec: number) => void) | null>(null)
  const paintedOnce = useRef(false)
  const priorityRef = useRef(priority)
  const pageVisible = usePageVisible()
  const stillNow = usePrefersReducedMotion() || still
  const w = portrait ? PORTRAIT_W : STAGE_W
  const h = portrait ? PORTRAIT_H : STAGE_H

  // Before the browser paints, so a card never shows an empty window first. Hidden kept pages paint once at mount
  // (during a quiet moment) and defer theme repaints until shown again.
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    if (paintedOnce.current && !pageVisible) return
    let made: { stage: PixelStage; image: ImageData } | null = null
    const paint = (sec: number) => {
      made ??= { stage: new PixelStage(w, h), image: ctx.createImageData(w, h) }
      const { stage, image } = made
      stage.bare = bare
      const at = light?.current
      stage.setLightOffset(at?.x ?? 0, at?.y ?? 0, Boolean(at))
      renderPixelScene(stage, scene, buildPixelPalette(hue, dark), sec, { finished: foil, pointerX: at ? (at.x + 1) / 2 : null })
      stage.blit(ctx, image)
      return image
    }
    const key = [scene, hue, dark, w, h, foil, bare].join(' ')
    const known = firstMoments.get(key)
    if (known) ctx.putImageData(known, 0, 0)
    else {
      const first = ctx.createImageData(w, h)
      first.data.set(paint(STILL_AT).data)
      firstMoments.set(key, first)
    }
    paintedOnce.current = true
    paintRef.current = paint
    return stillNow ? undefined : animatePixels(canvas, paint, priorityRef.current, STILL_AT)
  }, [scene, hue, dark, foil, stillNow, bare, light, w, h, pageVisible])

  useEffect(() => {
    priorityRef.current = priority
    if (paintRef.current) setLooked(paintRef.current, priority)
  }, [priority])

  return <canvas ref={canvasRef} width={w} height={h} aria-hidden="true" className={className ? `sx-pixels ${className}` : 'sx-pixels'} />
}
