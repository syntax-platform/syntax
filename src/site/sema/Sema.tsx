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
  PixelSema,
  type PixelSemaDragLaunchInfo,
  type PixelSemaLookPoint,
  type PixelSemaProps,
  type PixelSemaRenderInfo,
  type PixelSemaSkin,
  type PixelSemaState,
} from './pixel/PixelSema'
import {
  MIN_SEMA_SIZE,
  SEMA_STRETCH_PRESETS,
  SEMA_STRETCH_PRESET_LIST,
  SEMA_TIERS,
  clampSemaSize,
  selectSemaTier,
  type SemaStretchPreset,
  type SemaTier,
  type SemaTierId,
  type SemaVariant,
} from './pixel/tiers'

export type { SemaExpressionName, SemaShapeName, SemaTailName, StateId }
export type { SemaStretchPreset, SemaTier, SemaTierId, SemaVariant }
export type SemaState = PixelSemaState
export type SemaLookPoint = PixelSemaLookPoint
export type SemaDragLaunchInfo = PixelSemaDragLaunchInfo
export type SemaRenderInfo = PixelSemaRenderInfo
export type SemaSkin = PixelSemaSkin
export type SemaProps = PixelSemaProps

export {
  PixelSema,
  SEMA_REST_COMMA_PATHS,
  MIN_SEMA_SIZE,
  SEMA_TIERS,
  SEMA_STRETCH_PRESETS,
  SEMA_STRETCH_PRESET_LIST,
  clampSemaSize,
  selectSemaTier,
}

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
  return <PixelSema {...props} />
}
