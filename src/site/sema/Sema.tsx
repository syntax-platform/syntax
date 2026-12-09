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
 * Sema companion rendered with the approved lit pixel-art Sema
 * (origin/trial/sema-pixel commit 75abcc9, trial/sema/lit-before/).
 * The legacy smooth SVG Sema renderer is deprecated.
 */
export function Sema(props: SemaProps) {
  const look = useSemaLook()
  return <PixelSema {...props} shape={props.shape ?? look.shape} tail={props.tail ?? look.tail} />
}
