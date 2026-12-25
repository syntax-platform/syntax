import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { usePrefersReducedMotion } from '../ui/useMedia'
import { live, type Live } from './live'
import type { SyntaxHue } from './palette'
import type { Picture, PixelLight } from './picture'
import type { SceneId } from './scenes'
import { getShape, isSculpted, shapeHere, type Sculpted } from './sculpture'
import { PORTRAIT_H, PORTRAIT_W, STAGE_H, STAGE_W } from './stage'
import { putStill, STILL_AT } from './stills'
import './pixels.css'

export interface PixelSceneCanvasProps {
  scene: SceneId | Sculpted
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
  /** Hands over the way to move the light, so moving it never renders anything in React. */
  light?: RefObject<((light: PixelLight) => void) | null>
  className?: string
}

/** One of the pixel scenes, alive while it is on screen. */
export function PixelSceneCanvas({ scene, hue, dark, portrait = false, foil = false, still = false, priority = false, bare = false, light, className }: PixelSceneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const moving = useRef<Live | null>(null)
  const moves = !(usePrefersReducedMotion() || still || isSculpted(scene))
  const w = portrait ? PORTRAIT_W : STAGE_W
  const h = portrait ? PORTRAIT_H : STAGE_H

  // Before the browser paints, so a card never shows an empty window first.
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const picture: Picture = { scene, hue, dark, w, h, foil, bare }
    if (isSculpted(scene) && !shapeHere(scene)) {
      let here = true
      getShape(scene).then(() => here && putStill(canvas, ctx, picture), () => here && putStill(canvas, ctx, { ...picture, scene: 'building-blocks' }))
      return () => { here = false }
    }
    const callOff = putStill(canvas, ctx, picture)
    if (!moves) return callOff
    const one = (moving.current = live(canvas, picture, STILL_AT))
    if (light) light.current = one && one.light
    return () => {
      callOff?.()
      if (light) light.current = null
      moving.current = null
      one?.drop()
    }
  }, [scene, hue, dark, foil, moves, bare, light, w, h])

  useEffect(() => moving.current?.play(true), [scene, hue, dark, foil, moves, bare, light, w, h])
  useEffect(() => moving.current?.look(priority), [priority, scene, hue, dark, foil, moves, bare, light, w, h])

  return <canvas ref={canvasRef} width={w} height={h} aria-hidden="true" className={className ? `sx-pixels ${className}` : 'sx-pixels'} />
}
