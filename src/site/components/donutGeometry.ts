export const DONUT_VIEWBOX_SIZE = 200
export const DONUT_CENTER = 100
export const DONUT_OUTER_RADIUS = 98
export const DONUT_INNER_RADIUS = 58
export const DONUT_GAP_PX = 6
export const DONUT_CORNER_RADIUS = 6

const TWO_PI = Math.PI * 2
const START_AT_TWELVE_OCLOCK = -Math.PI / 2

export interface DonutGeometryConfig {
  cx?: number
  cy?: number
  outerRadius?: number
  innerRadius?: number
  gapPx?: number
  cornerRadius?: number
}

export interface DonutSegmentInput {
  id: string
  count: number
}

export interface DonutSegmentGeometry {
  id: string
  index: number
  count: number
  share: number
  /** Nominal start angle in radians (starts at -Math.PI / 2, clockwise). */
  startAngle: number
  /** Nominal end angle in radians (clockwise). */
  endAngle: number
  /** Nominal angular sweep in radians. Sum across all segments equals 2 * Math.PI. */
  sweepAngle: number
  /** Effective parallel gap width in viewBox units (0 for a single 100% ring). */
  gapWidth: number
  /** Effective corner radius on all four corners of this segment. */
  cornerRadius: number
  /** Outer-rim angular gap consumed at the divider boundaries of this segment (radians). */
  outerGapAngle: number
  /** Inner-rim angular gap consumed at the divider boundaries of this segment (radians). */
  innerGapAngle: number
  /** Outer-rim un-filleted edge-to-edge sweep in radians. */
  outerEdgeSweep: number
  /** Inner-rim un-filleted edge-to-edge sweep in radians. */
  innerEdgeSweep: number
  /** Exact SVG path `d` attribute string. */
  pathD: string
  /** Midpoint angle in radians. */
  midAngle: number
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(2) : '0.00'
}

function polar(cx: number, cy: number, radius: number, angle: number): [number, number] {
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]
}

function rayOffsetPoint(
  cx: number,
  cy: number,
  angle: number,
  radialDist: number,
  tangentOffset: number,
): [number, number] {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  // Unit tangent vector in clockwise direction (+angle in SVG screen coords) is (-sin, cos).
  return [
    cx + radialDist * cos - tangentOffset * sin,
    cy + radialDist * sin + tangentOffset * cos,
  ]
}

function buildFullRingPath(cx: number, cy: number, outerR: number, innerR: number): string {
  return [
    `M ${fmt(cx)} ${fmt(cy - outerR)}`,
    `A ${fmt(outerR)} ${fmt(outerR)} 0 1 1 ${fmt(cx)} ${fmt(cy + outerR)}`,
    `A ${fmt(outerR)} ${fmt(outerR)} 0 1 1 ${fmt(cx)} ${fmt(cy - outerR)}`,
    'Z',
    `M ${fmt(cx)} ${fmt(cy - innerR)}`,
    `A ${fmt(innerR)} ${fmt(innerR)} 0 1 0 ${fmt(cx)} ${fmt(cy + innerR)}`,
    `A ${fmt(innerR)} ${fmt(innerR)} 0 1 0 ${fmt(cx)} ${fmt(cy - innerR)}`,
    'Z',
  ].join(' ')
}

function buildRoundedSegmentPath(params: {
  cx: number
  cy: number
  outerR: number
  innerR: number
  startAngle: number
  endAngle: number
  halfGap: number
  cornerRadius: number
}): {
  pathD: string
  effectiveHalfGap: number
  effectiveCornerRadius: number
  outerGapAngle: number
  innerGapAngle: number
  outerEdgeSweep: number
  innerEdgeSweep: number
} {
  const { cx, cy, outerR, innerR, startAngle, endAngle } = params
  const sweep = endAngle - startAngle
  const halfSweep = sweep / 2

  // Clamp halfGap for ultra-narrow slices so inner edges never cross.
  const maxHalfGapAtInner =
    halfSweep < Math.PI / 2 ? innerR * Math.sin(halfSweep) * 0.94 : innerR * 0.94
  const h = Math.max(0, Math.min(params.halfGap, maxHalfGapAtInner))

  const outerGapAngle = 2 * Math.asin(Math.min(0.9999, h / outerR))
  const innerGapAngle = 2 * Math.asin(Math.min(0.9999, h / innerR))
  const outerEdgeSweep = Math.max(0, sweep - outerGapAngle)
  const innerEdgeSweep = Math.max(0, sweep - innerGapAngle)

  // Compute maximum valid fillet radius r for this segment's sweep and ring thickness.
  const maxCornerByThickness = (outerR - innerR) * 0.48
  let maxCornerByAngle = maxCornerByThickness
  if (halfSweep < Math.PI / 2) {
    const sinHalf = Math.sin(halfSweep) * 0.985
    if (sinHalf >= 1) {
      maxCornerByAngle = maxCornerByThickness
    } else {
      maxCornerByAngle = Math.max(0, (innerR * sinHalf - h) / (1 - sinHalf))
    }
  }
  const r = Math.max(0, Math.min(params.cornerRadius, maxCornerByThickness, maxCornerByAngle))

  if (r < 0.25) {
    // Sharp-corner parallel-gap fallback for tiny slivers.
    const alphaO = outerGapAngle / 2
    const alphaI = innerGapAngle / 2
    const aStart = startAngle + alphaO
    const aEnd = endAngle - alphaO
    const bStart = startAngle + alphaI
    const bEnd = endAngle - alphaI
    const [ax0, ay0] = polar(cx, cy, outerR, aStart)
    const [ax1, ay1] = polar(cx, cy, outerR, aEnd)
    const [bx1, by1] = polar(cx, cy, innerR, bEnd)
    const [bx0, by0] = polar(cx, cy, innerR, bStart)
    const largeOuter = aEnd - aStart > Math.PI ? 1 : 0
    const largeInner = bEnd - bStart > Math.PI ? 1 : 0
    return {
      pathD: [
        `M ${fmt(ax0)} ${fmt(ay0)}`,
        `A ${fmt(outerR)} ${fmt(outerR)} 0 ${largeOuter} 1 ${fmt(ax1)} ${fmt(ay1)}`,
        `L ${fmt(bx1)} ${fmt(by1)}`,
        `A ${fmt(innerR)} ${fmt(innerR)} 0 ${largeInner} 0 ${fmt(bx0)} ${fmt(by0)}`,
        'Z',
      ].join(' '),
      effectiveHalfGap: h,
      effectiveCornerRadius: 0,
      outerGapAngle,
      innerGapAngle,
      outerEdgeSweep,
      innerEdgeSweep,
    }
  }

  const betaO = Math.asin(Math.min(0.9999, (h + r) / (outerR - r)))
  const betaI = Math.asin(Math.min(0.9999, (h + r) / (innerR + r)))

  const outerArcStart = startAngle + betaO
  const outerArcEnd = endAngle - betaO
  const innerArcStart = startAngle + betaI
  const innerArcEnd = endAngle - betaI

  const dO = Math.sqrt(Math.max(0, (outerR - r) ** 2 - (h + r) ** 2))
  const dI = Math.sqrt(Math.max(0, (innerR + r) ** 2 - (h + r) ** 2))

  const [a0x, a0y] = polar(cx, cy, outerR, outerArcStart)
  const [a1x, a1y] = polar(cx, cy, outerR, outerArcEnd)
  const [p1x, p1y] = rayOffsetPoint(cx, cy, endAngle, dO, -h)
  const [p2x, p2y] = rayOffsetPoint(cx, cy, endAngle, dI, -h)
  const [b1x, b1y] = polar(cx, cy, innerR, innerArcEnd)
  const [b0x, b0y] = polar(cx, cy, innerR, innerArcStart)
  const [p3x, p3y] = rayOffsetPoint(cx, cy, startAngle, dI, h)
  const [p4x, p4y] = rayOffsetPoint(cx, cy, startAngle, dO, h)

  const largeOuter = outerArcEnd - outerArcStart > Math.PI ? 1 : 0
  const largeInner = innerArcEnd - innerArcStart > Math.PI ? 1 : 0

  const pathD = [
    `M ${fmt(a0x)} ${fmt(a0y)}`,
    `A ${fmt(outerR)} ${fmt(outerR)} 0 ${largeOuter} 1 ${fmt(a1x)} ${fmt(a1y)}`,
    `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(p1x)} ${fmt(p1y)}`,
    `L ${fmt(p2x)} ${fmt(p2y)}`,
    `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(b1x)} ${fmt(b1y)}`,
    `A ${fmt(innerR)} ${fmt(innerR)} 0 ${largeInner} 0 ${fmt(b0x)} ${fmt(b0y)}`,
    `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(p3x)} ${fmt(p3y)}`,
    `L ${fmt(p4x)} ${fmt(p4y)}`,
    `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(a0x)} ${fmt(a0y)}`,
    'Z',
  ].join(' ')

  return {
    pathD,
    effectiveHalfGap: h,
    effectiveCornerRadius: r,
    outerGapAngle,
    innerGapAngle,
    outerEdgeSweep,
    innerEdgeSweep,
  }
}

/**
 * Computes clockwise SVG donut segments starting at 12 o'clock with parallel
 * radial gaps and rounded inner and outer corners.
 */
export function buildDonutSegments(
  inputs: readonly DonutSegmentInput[],
  config: DonutGeometryConfig = {},
): DonutSegmentGeometry[] {
  const cx = config.cx ?? DONUT_CENTER
  const cy = config.cy ?? DONUT_CENTER
  const outerR = config.outerRadius ?? DONUT_OUTER_RADIUS
  const innerR = config.innerRadius ?? DONUT_INNER_RADIUS
  const gapPx = config.gapPx ?? DONUT_GAP_PX
  const cornerRadius = config.cornerRadius ?? DONUT_CORNER_RADIUS

  const positive = inputs.filter(item => Number.isFinite(item.count) && item.count > 0)
  const total = positive.reduce((sum, item) => sum + item.count, 0)
  if (positive.length === 0 || total <= 0) return []

  if (positive.length === 1) {
    const only = positive[0]!
    return [
      {
        id: only.id,
        index: 0,
        count: only.count,
        share: 1,
        startAngle: START_AT_TWELVE_OCLOCK,
        endAngle: START_AT_TWELVE_OCLOCK + TWO_PI,
        sweepAngle: TWO_PI,
        gapWidth: 0,
        cornerRadius: 0,
        outerGapAngle: 0,
        innerGapAngle: 0,
        outerEdgeSweep: TWO_PI,
        innerEdgeSweep: TWO_PI,
        pathD: buildFullRingPath(cx, cy, outerR, innerR),
        midAngle: START_AT_TWELVE_OCLOCK + Math.PI,
      },
    ]
  }

  let cursor = START_AT_TWELVE_OCLOCK
  const halfGap = gapPx / 2

  return positive.map((item, idx) => {
    const share = item.count / total
    const startAngle = cursor
    const isLast = idx === positive.length - 1
    const endAngle = isLast ? START_AT_TWELVE_OCLOCK + TWO_PI : cursor + share * TWO_PI
    const sweepAngle = endAngle - startAngle
    cursor = endAngle

    const built = buildRoundedSegmentPath({
      cx,
      cy,
      outerR,
      innerR,
      startAngle,
      endAngle,
      halfGap,
      cornerRadius,
    })

    return {
      id: item.id,
      index: idx,
      count: item.count,
      share,
      startAngle,
      endAngle,
      sweepAngle,
      gapWidth: built.effectiveHalfGap * 2,
      cornerRadius: built.effectiveCornerRadius,
      outerGapAngle: built.outerGapAngle,
      innerGapAngle: built.innerGapAngle,
      outerEdgeSweep: built.outerEdgeSweep,
      innerEdgeSweep: built.innerEdgeSweep,
      pathD: built.pathD,
      midAngle: startAngle + sweepAngle / 2,
    }
  })
}
