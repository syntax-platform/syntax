export type NotchAlign = 'center' | 'start' | 'top-right' | 'top-left'

export interface NotchedIslandPathInput {
  width: number
  height: number
  notchSize: number
  notchGap?: number
  notchAlign?: NotchAlign
  /** Optional explicit x-coordinate (px from left edge) for the notch center when notchAlign="start". */
  notchCenter?: number
  /**
   * Optional horizontal offset (px outside the inner vertical edge) for the
   * circle center when notchAlign is "top-right" or "top-left" (e.g. half the
   * gap between two side-by-side split tabs). Defaults to 0.
   */
  notchOffset?: number
  cornerRadius?: number
  filletRadius?: number
  strokeWidth?: number
  /**
   * Vertical radius over horizontal radius of the notch (default 1, a circle).
   * Every notch and fillet y offset is scaled by it, so a squashed notch is an
   * ellipse that hugs a tilted orbit. A vertical scale keeps every join tangent
   * and the side lines vertical.
   */
  notchSquash?: number
}

export interface NotchedIslandPathResult {
  path: string
  cx: number
  cy: number
  notchRadius: number
  /** Vertical radius of the notch (notchRadius times notchSquash). */
  notchRadiusY: number
  hasNotch: boolean
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString()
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
 * circular top-edge notch. The circle's centre sits on the top edge (y = y0)
 * so half of the round item rises above the tab while the outline curves
 * cleanly underneath it with rounded corner joins (filletRadius).
 */
export function buildNotchedIslandPath({
  width,
  height,
  notchSize,
  notchGap = 10,
  notchAlign = 'center',
  notchCenter,
  notchOffset = 0,
  cornerRadius = 22,
  filletRadius = 10,
  strokeWidth = 2,
  notchSquash = 1,
}: NotchedIslandPathInput): NotchedIslandPathResult {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { path: '', cx: 0, cy: 0, notchRadius: 0, notchRadiusY: 0, hasNotch: false }
  }
  const k = Number.isFinite(notchSquash) && notchSquash > 0 ? notchSquash : 1

  const inset = strokeWidth / 2
  const x0 = inset
  const y0 = inset
  const x1 = Math.max(x0, width - inset)
  const y1 = Math.max(y0, height - inset)
  const innerW = x1 - x0
  const innerH = y1 - y0
  const rc = Math.max(0, Math.min(cornerRadius - inset, innerW / 2, innerH / 2))

  const notchRadius = notchSize > 0 ? notchSize / 2 + Math.max(0, notchGap) : 0
  const rf = Math.max(0, filletRadius)
  const minEdgeMargin = 4
  const notchRadiusY = notchRadius * k
  const notchArc = `A ${fmt(notchRadius)} ${fmt(notchRadiusY)} 0 0 0`
  const filletArc = `A ${fmt(rf)} ${fmt(rf * k)} 0 0 1`

  if (notchAlign === 'top-right' || notchAlign === 'top-left') {
    const h = Math.max(0, Number.isFinite(notchOffset) ? notchOffset : 0)
    const cx = notchAlign === 'top-right' ? x1 + h : x0 - h
    const dxTop = notchRadius > 0 ? Math.sqrt(notchRadius * notchRadius + 2 * notchRadius * rf) : 0
    const radTerm = (notchRadius + rf) * (notchRadius + rf) - (h + rf) * (h + rf)
    const canArc = notchRadius > h && radTerm > 0
    const dySide = canArc ? Math.sqrt(radTerm) : 0
    const ratio = notchRadius > 0 ? notchRadius / (notchRadius + rf) : 0

    const fitsHorizontal =
      canArc &&
      (notchAlign === 'top-right'
        ? cx - dxTop >= x0 + rc + minEdgeMargin
        : cx + dxTop <= x1 - rc - minEdgeMargin)
    const fitsVertical = canArc && y0 + dySide * k <= y1 - rc - minEdgeMargin

    if (!fitsHorizontal || !fitsVertical) {
      return {
        path: buildRoundedRectPath(x0, y0, x1, y1, rc),
        cx,
        cy: y0,
        notchRadius,
        notchRadiusY,
        hasNotch: false,
      }
    }

    if (notchAlign === 'top-right') {
      const p1x = cx - dxTop
      const p2x = cx - ratio * dxTop
      const p2y = y0 + ratio * rf * k
      const p3x = cx - ratio * (h + rf)
      const p3y = y0 + ratio * dySide * k
      const p4y = y0 + dySide * k

      const commands = [`M ${fmt(x0 + rc)} ${fmt(y0)}`, `L ${fmt(p1x)} ${fmt(y0)}`]
      if (rf > 0) {
        commands.push(`${filletArc} ${fmt(p2x)} ${fmt(p2y)}`)
      }
      commands.push(`${notchArc} ${fmt(p3x)} ${fmt(p3y)}`)
      if (rf > 0) {
        commands.push(`${filletArc} ${fmt(x1)} ${fmt(p4y)}`)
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
        notchRadius,
        notchRadiusY,
        hasNotch: true,
      }
    }

    // notchAlign === 'top-left'
    const p1y = y0 + dySide * k
    const p2x = cx + ratio * (h + rf)
    const p2y = y0 + ratio * dySide * k
    const p3x = cx + ratio * dxTop
    const p3y = y0 + ratio * rf * k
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
      commands.push(`${filletArc} ${fmt(p2x)} ${fmt(p2y)}`)
    }
    commands.push(`${notchArc} ${fmt(p3x)} ${fmt(p3y)}`)
    if (rf > 0) {
      commands.push(`${filletArc} ${fmt(p4x)} ${fmt(y0)}`)
    }
    commands.push('Z')

    return {
      path: commands.join(' '),
      cx,
      cy: y0,
      notchRadius,
      notchRadiusY,
      hasNotch: true,
    }
  }

  const dx = notchRadius > 0 ? Math.sqrt(notchRadius * notchRadius + 2 * notchRadius * rf) : 0
  const minRequiredWidth = 2 * rc + 2 * dx + 2 * minEdgeMargin
  const fitsHorizontally = notchRadius > 0 && innerW >= minRequiredWidth
  const fitsVertically = notchRadius > 0 && notchRadiusY < innerH - rc

  if (!fitsHorizontally || !fitsVertically) {
    const fallbackCx = notchAlign === 'start' ? Math.min(width / 2, x0 + rc + notchSize / 2) : width / 2
    return {
      path: buildRoundedRectPath(x0, y0, x1, y1, rc),
      cx: fallbackCx,
      cy: y0,
      notchRadius,
      notchRadiusY,
      hasNotch: false,
    }
  }

  const minCx = x0 + rc + dx + minEdgeMargin
  const maxCx = x1 - rc - dx - minEdgeMargin
  const desiredCx =
    notchAlign === 'start'
      ? Math.max(minCx, typeof notchCenter === 'number' && Number.isFinite(notchCenter) ? notchCenter : 24 + notchRadius)
      : width / 2
  const cx = Math.min(maxCx, Math.max(minCx, desiredCx))

  // Tangent points between the top edge, the rounded joins (fillets), and the notch arc.
  const p1x = cx - dx
  const p4x = cx + dx
  const ratio = notchRadius / (notchRadius + rf)
  const p2x = cx - ratio * dx
  const p2y = y0 + ratio * rf * k
  const p3x = cx + ratio * dx
  const p3y = p2y

  const commands = [
    `M ${fmt(x0 + rc)} ${fmt(y0)}`,
    `L ${fmt(p1x)} ${fmt(y0)}`,
  ]

  if (rf > 0) {
    commands.push(`${filletArc} ${fmt(p2x)} ${fmt(p2y)}`)
  }

  commands.push(`${notchArc} ${fmt(p3x)} ${fmt(p3y)}`)

  if (rf > 0) {
    commands.push(`${filletArc} ${fmt(p4x)} ${fmt(y0)}`)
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
    notchRadius,
    notchRadiusY,
    hasNotch: true,
  }
}

/**
 * The largest round item (diameter in px) whose notch still fits a tab of the
 * given width, using the same fit rule as buildNotchedIslandPath. The rule is
 * horizontal only, so it holds for a squashed (elliptical) notch too: the
 * squash scales y offsets and leaves every x position unchanged. Callers that
 * must keep a notch on narrow screens shrink what sits in it to this size.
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
