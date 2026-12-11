import {
  SEMA_REST_COMMA_PATHS,
  closedPath,
  resolveShapeRadii,
  toPoints,
  type SemaExpressionName,
  type SemaShapeName,
  type SemaTailName,
  type StateId,
} from './bloub'
import {
  MIN_SEMA_SIZE,
  PixelSema,
  type PixelSemaDragLaunchInfo,
  type PixelSemaLookPoint,
  type PixelSemaProps,
  type PixelSemaSkin,
  type PixelSemaState,
  type PixelSemaVariant,
} from './pixel/PixelSema'
import { useSemaLook } from './semaLook'

export type { SemaExpressionName, SemaShapeName, SemaTailName, StateId }
export type SemaState = PixelSemaState
export type SemaLookPoint = PixelSemaLookPoint
export type SemaDragLaunchInfo = PixelSemaDragLaunchInfo
export type SemaSkin = PixelSemaSkin
export type SemaVariant = PixelSemaVariant
export type SemaProps = PixelSemaProps

export { MIN_SEMA_SIZE, PixelSema, SEMA_REST_COMMA_PATHS }

export const SEMA_REST_COMMA_PATH = SEMA_REST_COMMA_PATHS.jenson
export const SEMA_REST_COMMA_JENSON_PATH = SEMA_REST_COMMA_PATHS.jenson
export const SEMA_JENSON_HEAD_PATH = closedPath(
  toPoints({ radii: resolveShapeRadii('jenson'), rot: 0, cx: 0, cy: 0, sx: 1, sy: 1 }, 100),
)

/**
 * Sema is the site companion. Pass `size` in CSS pixels (minimum 24). `variant="full"` draws head, tail, and shadow;
 * `variant="face"` draws a round head portrait. `edge="smooth"` softens the portrait outline. See `SEMA_SITES` for
 * the sizes in use and `#/dev/sema` for the gallery.
 *
 * Use `state` and `expression` for reactions, and `shape`, `skin`, `tail`, and `showTail` for appearance. The tail
 * defaults to the one selected in Settings. `blinkKey` cues one blink, and `speakLevel` drives the speaking state.
 *
 * `lookAt` aims at a point with each axis from -1 to 1. Without a target, `followCursor` enables pointer tracking.
 * `interactive` enables poking and pulling, with `onPoke` and `onDragLaunch` at `dragLaunchThresholdPx`.
 * `animationPaused` shows a settled frame. `ariaLabel`, `decorative`, and `className` configure the rendered element.
 */
export function Sema(props: SemaProps) {
  const look = useSemaLook()
  return <PixelSema {...props} tail={props.tail ?? look.tail} />
}
