/**
 * Framework free entry: the engine wrapper, the renderer and the face kit.
 * No React and no DOM, so Node scripts and tests can use it.
 */
export { C, PALETTES, SLOT_COUNT, parseHex, type ColorSlot, type PixelTheme } from './palette.ts'
export { createFrame, getPx, setPx, countOpaque, mirrorSprite, type PixelFrame, type Sprite } from './grid.ts'
export { hash01, createRng } from './random.ts'
export { flattenPath, parseMatrix, type Pt } from './svg-path.ts'
export { Mask } from './raster.ts'
export { frontNormal, headRadii, readEye, type EyeReading } from './head3d.ts'
export { BLOCK_COMMA, COMMA_PIVOT_Y, commaFacing, projectComma, type CommaPose } from './comma.ts'
export { FACE_DECOR, TALK, eyeSprite, type FaceDecor } from './features.ts'
export { GRID_H, GRID_W, ORIGIN_X, ORIGIN_Y, R, renderBotFrame, type RenderOptions } from './render.ts'
export {
  PIXEL_EXPRESSIONS,
  PIXEL_STATES,
  POKE_DURATION,
  PixelSemaEngine,
  isPixelExpression,
  isPixelState,
  type EngineOptions,
  type FrameOptions,
  type PixelStateName,
  type ShortcutState,
} from './engine.ts'
export { drawFrame, pickScale } from './canvas.ts'
export type { SemaExpressionName } from '@syntax/sema'
