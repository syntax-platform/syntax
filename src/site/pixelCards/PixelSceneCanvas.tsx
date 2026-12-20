import { useLayoutEffect, useRef, type RefObject } from 'react'
import { usePrefersReducedMotion } from '../ui/useMedia'
import { buildPixelPalette, type SyntaxHue } from './palette'
import { animatePixels } from './pixelClock'
import { renderPixelScene, type SceneId } from './scenes'
import { PixelStage, PORTRAIT_H, PORTRAIT_W, STAGE_H, STAGE_W } from './stage'
import './pixels.css'

/** The moment of its loop a picture stands still at: every scene is at its fullest here. */
const STILL_AT = 1.2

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
  const stillNow = usePrefersReducedMotion() || still
  const w = portrait ? PORTRAIT_W : STAGE_W
  const h = portrait ? PORTRAIT_H : STAGE_H

  // Before the browser paints, so a card never shows an empty window first.
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const stage = new PixelStage(w, h)
    stage.bare = bare
    const image = ctx.createImageData(w, h)
    const palette = buildPixelPalette(hue, dark)
    const paint = (sec: number) => {
      const at = light?.current
      stage.setLightOffset(at?.x ?? 0, at?.y ?? 0, Boolean(at))
      renderPixelScene(stage, scene, palette, sec, { finished: foil, pointerX: at ? (at.x + 1) / 2 : null })
      stage.blit(ctx, image)
    }
    paint(STILL_AT)
    return stillNow ? undefined : animatePixels(canvas, paint, priority)
  }, [scene, hue, dark, foil, stillNow, priority, bare, light, w, h])

  return <canvas ref={canvasRef} width={w} height={h} aria-hidden="true" className={className ? `sx-pixels ${className}` : 'sx-pixels'} />
}
