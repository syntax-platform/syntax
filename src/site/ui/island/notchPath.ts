export type NotchAlign = 'center' | 'start' | 'top-right' | 'top-left'

export interface NotchedIslandPathInput {
  width: number
  height: number
  /** Horizontal diameter in px of the item sitting in the notch. */
  notchSize: number
  /**
   * Optional vertical diameter in px for an elliptical cutout (defaults to
   * notchSize for a circular cutout).
   */
  notchHeight?: number
  notchGap?: number
  notchAlign?: NotchAlign
  /** Optional explicit x-coordinate (px from left edge) for the notch center when notchAlign="start". */
  notchCenter?: number
  /**
   * Optional horizontal offset (px outside the inner vertical edge) for the
   * cutout center when notchAlign is "top-right" or "top-left" (e.g. half the
   * gap between two side-by-side split tabs). Defaults to 0.
   */
  notchOffset?: number
  cornerRadius?: number
  filletRadius?: number
  strokeWidth?: number
}

export interface NotchedIslandPathResult {
  path: string
  cx: number
  cy: number
  notchRadius: number
  notchRadiusX: number
  notchRadiusY: number
  hasNotch: boolean
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString()
}

interface EllipseFilletSolution {
  /** Ellipse angle in [0, pi/2] where the fillet meets the ellipse. */
  t: number
  /** Horizontal offset |x - cx| of the tangent point on the ellipse. */
  u: number
  /** Vertical offset |y - cy| of the tangent point on the ellipse. */
  v: number
  /** Distance along the straight edge from the ellipse axis to the edge tangent point. */
  edgeOffset: number
}

/**
 * Finds the exact C1 tangent-continuous circular fillet (radius rf) joining
 * the horizontal top edge y = cy to the lower half of an axis-aligned ellipse
 * (semi-axes rx, ry centered at (cx, cy)).
 */
function solveEllipseTopFillet(rx: number, ry: number, rf: number): EllipseFilletSolution {
  if (rf <= 0) {
    return { t: 0, u: rx, v: 0, edgeOffset: rx }
  }
  if (Math.abs(rx - ry) < 1e-6) {
    const dx = Math.sqrt(rx * rx + 2 * rx * rf)
    const ratio = rx / (rx + rf)
    const u = ratio * dx
    const v = ratio * rf
    return { t: Math.atan2(v / ry, u / rx), u, v, edgeOffset: dx }
  }
  let lo = 0
  let hi = Math.PI / 2
  for (let i = 0; i < 48; i += 1) {
    const mid = (lo + hi) / 2
    const ct = Math.cos(mid)
    const st = Math.sin(mid)
    const denom = Math.hypot(ct / rx, st / ry)
    const fy = ry * st + (rf * (st / ry)) / denom
    if (fy < rf) lo = mid
    else hi = mid
  }
  const t = (lo + hi) / 2
  const ct = Math.cos(t)
  const st = Math.sin(t)
  const denom = Math.hypot(ct / rx, st / ry)
  const u = rx * ct
  const v = ry * st
  const edgeOffset = u + (rf * (ct / rx)) / denom
  return { t, u, v, edgeOffset }
}

/**
 * Finds the exact C1 tangent-continuous circular fillet (radius rf) joining
 * the vertical inner edge (distance h from cx) to the lower half of an
 * axis-aligned ellipse (semi-axes rx, ry centered at (cx, cy)).
 */
function solveEllipseSideFillet(
  rx: number,
  ry: number,
  h: number,
  rf: number,
): EllipseFilletSolution | null {
  if (rx <= h) return null
  if (rf <= 0) {
    const ct = h / rx
    const st = Math.sqrt(Math.max(0, 1 - ct * ct))
    return { t: Math.acos(ct), u: h, v: ry * st, edgeOffset: ry * st }
  }
  if (Math.abs(rx - ry) < 1e-6) {
    const radTerm = (rx + rf) * (rx + rf) - (h + rf) * (h + rf)
    if (radTerm <= 0) return null
    const dy = Math.sqrt(radTerm)
    const ratio = rx / (rx + rf)
    const u = ratio * (h + rf)
    const v = ratio * dy
    return { t: Math.atan2(v / ry, u / rx), u, v, edgeOffset: dy }
  }
  const target = h + rf
  // g(t) = rx*cos(t) + rf*(cos(t)/rx)/hypot(cos(t)/rx, sin(t)/ry) decreases from rx+rf to 0.
  let lo = 0
  let hi = Math.PI / 2
  for (let i = 0; i < 48; i += 1) {
    const mid = (lo + hi) / 2
    const ct = Math.cos(mid)
    const st = Math.sin(mid)
    const denom = Math.hypot(ct / rx, st / ry)
    const gx = rx * ct + (rf * (ct / rx)) / denom
    if (gx > target) lo = mid
    else hi = mid
  }
  const t = (lo + hi) / 2
  const ct = Math.cos(t)
  const st = Math.sin(t)
  const denom = Math.hypot(ct / rx, st / ry)
  const u = rx * ct
  const v = ry * st
  const edgeOffset = v + (rf * (st / ry)) / denom
  return { t, u, v, edgeOffset }
}

function buildRoundedRectPath(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r: number,
): string {
  return [
    `M ${fmt(x0 + r)} ${fmt(y0)}`,
    `L ${fmt(x1 - r)} ${fmt(y0)}`,
    `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(x1)} ${fmt(y0 + r)}`,
    `L ${fmt(x1)} ${fmt(y1 - r)}`,
    `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(x1 - r)} ${fmt(y1)}`,
    `L ${fmt(x0 + r)} ${fmt(y1)}`,
    `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(x0)} ${fmt(y1 - r)}`,
    `L ${fmt(x0)} ${fmt(y0 + r)}`,
    `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(x0 + r)} ${fmt(y0)}`,
    'Z',
  ].join(' ')
}

/**
 * Computes a single tangent-continuous SVG path for a Thick tab with a
 * circular or elliptical top-edge notch (or split corner notch for "top-right"
 * / "top-left"). The cutout's centre sits on the top edge (y = y0) so the
 * upper half rises above the tab while the outline hugs the lower half with
 * rounded corner joins (filletRadius).
 */
export function buildNotchedIslandPath({
  width,
  height,
  notchSize,
  notchHeight,
  notchGap = 10,
  notchAlign = 'center',
  notchCenter,
  notchOffset = 0,
  cornerRadius = 22,
  filletRadius = 10,
  strokeWidth = 2,
}: NotchedIslandPathInput): NotchedIslandPathResult {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return {
      path: '',
      cx: 0,
      cy: 0,
      notchRadius: 0,
      notchRadiusX: 0,
      notchRadiusY: 0,
      hasNotch: false,
    }
  }

  const inset = strokeWidth / 2
  const x0 = inset
  const y0 = inset
  const x1 = Math.max(x0, width - inset)
  const y1 = Math.max(y0, height - inset)
  const innerW = x1 - x0
  const innerH = y1 - y0
  const rc = Math.max(0, Math.min(cornerRadius - inset, innerW / 2, innerH / 2))

  const gap = Math.max(0, notchGap)
  const resolvedHeight =
    typeof notchHeight === 'number' && Number.isFinite(notchHeight) && notchHeight > 0
      ? notchHeight
      : notchSize
  const rx = notchSize > 0 ? notchSize / 2 + gap : 0
  const ry = notchSize > 0 ? resolvedHeight / 2 + gap : 0
  const rf = Math.max(0, filletRadius)
  const minEdgeMargin = 4

  if (notchAlign === 'top-right' || notchAlign === 'top-left') {
    const h = Math.max(0, Number.isFinite(notchOffset) ? notchOffset : 0)
    const cx = notchAlign === 'top-right' ? x1 + h : x0 - h
    const topFillet = rx > 0 && ry > 0 ? solveEllipseTopFillet(rx, ry, rf) : null
    const sideFillet = rx > 0 && ry > 0 ? solveEllipseSideFillet(rx, ry, h, rf) : null
    const canArc =
      topFillet !== null &&
      sideFillet !== null &&
      topFillet.t < sideFillet.t

    const dxTop = topFillet ? topFillet.edgeOffset : 0
    const dySide = sideFillet ? sideFillet.edgeOffset : 0

    const fitsHorizontal =
      canArc &&
      (notchAlign === 'top-right'
        ? cx - dxTop >= x0 + rc + minEdgeMargin
        : cx + dxTop <= x1 - rc - minEdgeMargin)
    const fitsVertical = canArc && y0 + dySide <= y1 - rc - minEdgeMargin

    if (!fitsHorizontal || !fitsVertical || !topFillet || !sideFillet) {
      return {
        path: buildRoundedRectPath(x0, y0, x1, y1, rc),
        cx,
        cy: y0,
        notchRadius: rx,
        notchRadiusX: rx,
        notchRadiusY: ry,
        hasNotch: false,
      }
    }

    if (notchAlign === 'top-right') {
      const p1x = cx - dxTop
      const p2x = cx - topFillet.u
      const p2y = y0 + topFillet.v
      const p3x = cx - sideFillet.u
      const p3y = y0 + sideFillet.v
      const p4y = y0 + dySide

      const commands = [`M ${fmt(x0 + rc)} ${fmt(y0)}`, `L ${fmt(p1x)} ${fmt(y0)}`]
      if (rf > 0) {
        commands.push(`A ${fmt(rf)} ${fmt(rf)} 0 0 1 ${fmt(p2x)} ${fmt(p2y)}`)
      }
      commands.push(`A ${fmt(rx)} ${fmt(ry)} 0 0 0 ${fmt(p3x)} ${fmt(p3y)}`)
      if (rf > 0) {
        commands.push(`A ${fmt(rf)} ${fmt(rf)} 0 0 1 ${fmt(x1)} ${fmt(p4y)}`)
      }
      commands.push(
        `L ${fmt(x1)} ${fmt(y1 - rc)}`,
        `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x1 - rc)} ${fmt(y1)}`,
        `L ${fmt(x0 + rc)} ${fmt(y1)}`,
        `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x0)} ${fmt(y1 - rc)}`,
        `L ${fmt(x0)} ${fmt(y0 + rc)}`,
        `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x0 + rc)} ${fmt(y0)}`,
        'Z',
      )

      return {
        path: commands.join(' '),
        cx,
        cy: y0,
        notchRadius: rx,
        notchRadiusX: rx,
        notchRadiusY: ry,
        hasNotch: true,
      }
    }

    // notchAlign === 'top-left'
    const p1y = y0 + dySide
    const p2x = cx + sideFillet.u
    const p2y = y0 + sideFillet.v
    const p3x = cx + topFillet.u
    const p3y = y0 + topFillet.v
    const p4x = cx + dxTop

    const commands = [
      `M ${fmt(p4x)} ${fmt(y0)}`,
      `L ${fmt(x1 - rc)} ${fmt(y0)}`,
      `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x1)} ${fmt(y0 + rc)}`,
      `L ${fmt(x1)} ${fmt(y1 - rc)}`,
      `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x1 - rc)} ${fmt(y1)}`,
      `L ${fmt(x0 + rc)} ${fmt(y1)}`,
      `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x0)} ${fmt(y1 - rc)}`,
      `L ${fmt(x0)} ${fmt(p1y)}`,
    ]
    if (rf > 0) {
      commands.push(`A ${fmt(rf)} ${fmt(rf)} 0 0 1 ${fmt(p2x)} ${fmt(p2y)}`)
    }
    commands.push(`A ${fmt(rx)} ${fmt(ry)} 0 0 0 ${fmt(p3x)} ${fmt(p3y)}`)
    if (rf > 0) {
      commands.push(`A ${fmt(rf)} ${fmt(rf)} 0 0 1 ${fmt(p4x)} ${fmt(y0)}`)
    }
    commands.push('Z')

    return {
      path: commands.join(' '),
      cx,
      cy: y0,
      notchRadius: rx,
      notchRadiusX: rx,
      notchRadiusY: ry,
      hasNotch: true,
    }
  }

  const topFillet = rx > 0 && ry > 0 ? solveEllipseTopFillet(rx, ry, rf) : null
  const dx = topFillet ? topFillet.edgeOffset : 0
  const minRequiredWidth = 2 * rc + 2 * dx + 2 * minEdgeMargin
  const fitsHorizontally = rx > 0 && ry > 0 && innerW >= minRequiredWidth
  const fitsVertically = rx > 0 && ry > 0 && ry < innerH - rc

  if (!fitsHorizontally || !fitsVertically || !topFillet) {
    const fallbackCx = notchAlign === 'start' ? Math.min(width / 2, x0 + rc + notchSize / 2) : width / 2
    return {
      path: buildRoundedRectPath(x0, y0, x1, y1, rc),
      cx: fallbackCx,
      cy: y0,
      notchRadius: rx,
      notchRadiusX: rx,
      notchRadiusY: ry,
      hasNotch: false,
    }
  }

  const minCx = x0 + rc + dx + minEdgeMargin
  const maxCx = x1 - rc - dx - minEdgeMargin
  const desiredCx =
    notchAlign === 'start'
      ? Math.max(minCx, typeof notchCenter === 'number' && Number.isFinite(notchCenter) ? notchCenter : 24 + rx)
      : width / 2
  const cx = Math.min(maxCx, Math.max(minCx, desiredCx))

  // Tangent points between the top edge, the rounded joins (fillets), and the notch arc.
  const p1x = cx - dx
  const p4x = cx + dx
  const p2x = cx - topFillet.u
  const p2y = y0 + topFillet.v
  const p3x = cx + topFillet.u
  const p3y = p2y

  const commands = [
    `M ${fmt(x0 + rc)} ${fmt(y0)}`,
    `L ${fmt(p1x)} ${fmt(y0)}`,
  ]

  if (rf > 0) {
    commands.push(`A ${fmt(rf)} ${fmt(rf)} 0 0 1 ${fmt(p2x)} ${fmt(p2y)}`)
  }

  commands.push(`A ${fmt(rx)} ${fmt(ry)} 0 0 0 ${fmt(p3x)} ${fmt(p3y)}`)

  if (rf > 0) {
    commands.push(`A ${fmt(rf)} ${fmt(rf)} 0 0 1 ${fmt(p4x)} ${fmt(y0)}`)
  }

  commands.push(
    `L ${fmt(x1 - rc)} ${fmt(y0)}`,
    `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x1)} ${fmt(y0 + rc)}`,
    `L ${fmt(x1)} ${fmt(y1 - rc)}`,
    `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x1 - rc)} ${fmt(y1)}`,
    `L ${fmt(x0 + rc)} ${fmt(y1)}`,
    `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x0)} ${fmt(y1 - rc)}`,
    `L ${fmt(x0)} ${fmt(y0 + rc)}`,
    `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x0 + rc)} ${fmt(y0)}`,
    'Z',
  )

  return {
    path: commands.join(' '),
    cx,
    cy: y0,
    notchRadius: rx,
    notchRadiusX: rx,
    notchRadiusY: ry,
    hasNotch: true,
  }
}

/**
 * The largest round item (diameter in px) whose circular notch still fits a
 * tab of the given width, using the same fit rule as buildNotchedIslandPath.
 */
export function maxNotchSizeForWidth(
  width: number,
  notchGap = 10,
  cornerRadius = 22,
  filletRadius = 10,
  strokeWidth = 2,
): number {
  if (!Number.isFinite(width) || width <= 0) return 0
  const inset = strokeWidth / 2
  const innerW = width - 2 * inset
  const rc = Math.max(0, Math.min(cornerRadius - inset, innerW / 2))
  const minEdgeMargin = 4
  const dx = (innerW - 2 * rc - 2 * minEdgeMargin) / 2
  if (dx <= 0) return 0
  const rf = Math.max(0, filletRadius)
  // dx^2 = R^2 + 2 R rf, solved for the notch radius R.
  const radius = -rf + Math.sqrt(rf * rf + dx * dx)
  // Half a pixel of slack so rounding never tips it out of the fit.
  return Math.max(0, Math.floor(2 * (radius - Math.max(0, notchGap)) - 1))
}

/**
 * The largest elliptical item width (horizontal diameter in px, with vertical
 * diameter = width * aspectRatio) whose elliptical notch still fits a tab of
 * the given width, using the exact same fillet fit rule as buildNotchedIslandPath.
 */
export function maxEllipticalNotchWidthForWidth(
  width: number,
  aspectRatio: number,
  notchGap = 10,
  cornerRadius = 22,
  filletRadius = 10,
  strokeWidth = 2,
): number {
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(aspectRatio) || aspectRatio <= 0) {
    return 0
  }
  const inset = strokeWidth / 2
  const innerW = width - 2 * inset
  const rc = Math.max(0, Math.min(cornerRadius - inset, innerW / 2))
  const minEdgeMargin = 4
  const maxDx = (innerW - 2 * rc - 2 * minEdgeMargin) / 2
  if (maxDx <= 0) return 0

  const gap = Math.max(0, notchGap)
  const rf = Math.max(0, filletRadius)
  // Check if even size = 0 fits.
  if (gap > 0 && solveEllipseTopFillet(gap, gap, rf).edgeOffset > maxDx) {
    return 0
  }

  let lo = 0
  let hi = Math.max(0, innerW)
  for (let i = 0; i < 40; i += 1) {
    const mid = (lo + hi) / 2
    const rx = mid / 2 + gap
    const ry = (mid * aspectRatio) / 2 + gap
    if (solveEllipseTopFillet(rx, ry, rf).edgeOffset <= maxDx) {
      lo = mid
    } else {
      hi = mid
    }
  }
  return Math.max(0, Math.floor(lo) - 1)
}
