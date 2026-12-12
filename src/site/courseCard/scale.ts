import { SCENE_H, SCENE_W } from './pixels'

/**
 * Whole-number scale for a picture box.
 * Round to the nearest fit so a large box shows more of the scene and a small box crops in.
 * The scene is never stretched.
 */
export function pixelScale(boxW: number, boxH: number, sceneW = SCENE_W, sceneH = SCENE_H): number {
  if (boxW < 1 || boxH < 1) return 1
  const fit = Math.min(boxW / sceneW, boxH / sceneH)
  return Math.max(1, Math.round(fit))
}
