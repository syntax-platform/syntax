import type { Pt } from './svg-path.ts'

/**
 * The comma: the chunky block from the original pixel banner (a square dot
 * with a stepped tail that hooks down and left), as a 3D outline in bloub's
 * units (head radius 100, y down). It goes through the same projection bloub
 * uses for its own tail, so it turns, tilts and lags with the head, but the
 * outline stays a polygon instead of being smoothed into a spline.
 */
export const BLOCK_COMMA: readonly { x: number; y: number }[] = [
  { x: -32, y: -56 },
  { x: 32, y: -56 },
  { x: 46, y: -48 },
  { x: 46, y: 17 },
  { x: 5, y: 49 },
  { x: -32, y: 49 },
  { x: -43, y: 42 },
  { x: -43, y: 37 },
  { x: -8, y: 14 },
  { x: -8, y: 5 },
  { x: -32, y: 5 },
  { x: -46, y: -3 },
  { x: -46, y: -48 },
]

/** Distance from the head center to the comma's center, in bloub units. */
export const COMMA_PIVOT_Y = 176

export interface CommaPose {
  yaw: number
  pitch: number
  roll: number
  /** Body rotation from bloub's pose (passed through like the original rig). */
  bodyRot: number
  /** Offset of the comma rig, bloub units. */
  x: number
  y: number
  sx: number
  sy: number
  scale: number
}

/**
 * Projects the comma outline. The math matches bloub's
 * `projectSemicolonTail3D` (rotation, orbit parallax under the turning head,
 * weak perspective); only the spline step is left out so corners stay square.
 * Roll is damped and small angles snap to zero, since a block tilted by a
 * degree or two only adds jaggies.
 */
export function projectComma(pose: CommaPose, unit: number, z = 0): Pt[] {
  const d = Math.PI / 180
  let rollDeg = pose.roll * 0.85 * 0.3 + pose.bodyRot * 0.72
  if (Math.abs(rollDeg) < 3) rollDeg = 0
  const yRad = pose.yaw * d * 0.85
  const pRad = pose.pitch * d * 0.48
  const rRad = rollDeg * d
  const cY = Math.cos(yRad)
  const sY = Math.sin(yRad)
  const cP = Math.cos(pRad)
  const sP = Math.sin(pRad)
  const cR = Math.cos(rRad)
  const sR = Math.sin(rRad)
  const orbitX = Math.sin(yRad) * 16
  const orbitY = -Math.sin(pRad) * 6
  const orbitRot = pose.bodyRot * d * 0.52
  const cO = Math.cos(orbitRot)
  const sO = Math.sin(orbitRot)
  const camZ = 620
  return BLOCK_COMMA.map((v) => {
    const x1 = v.x * cR - v.y * sR
    const y1 = v.x * sR + v.y * cR
    const y2 = y1 * cP - z * sP
    const z2 = y1 * sP + z * cP
    const x3 = x1 * cY + z2 * sY
    const z3 = -x1 * sY + z2 * cY
    const bx = x3 * pose.sx * pose.scale + orbitX
    const by = (COMMA_PIVOT_Y + y2 * pose.scale) * pose.sy + orbitY
    const rx = bx * cO - by * sO + pose.x
    const ry = bx * sO + by * cO + pose.y
    const persp = camZ / (camZ - z3)
    return { x: rx * persp * unit, y: ry * persp * unit }
  })
}

/** Screen direction the comma faces, for its depth layers. */
export function commaFacing(pose: CommaPose): { x: number; y: number } {
  const d = Math.PI / 180
  const yRad = pose.yaw * d * 0.85
  const pRad = pose.pitch * d * 0.48
  return { x: Math.sin(yRad) * Math.cos(pRad), y: -Math.sin(pRad) }
}
