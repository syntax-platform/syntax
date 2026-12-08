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
  /**
   * Optional vertical offset (px above the top edge) for the notch centre,
   * e.g. half the gap between a tab above and the tabs below that share one
   * round hole. Defaults to 0 (centre on the edge).
   */
  notchOffsetY?: number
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
  /** How far the notch reaches below the edge. */
  notchDepth: number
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
 * round top-edge notch. By default the circle's centre sits on the top edge
 * (y = y0) so half of the round item rises above the tab while the outline
 * curves cleanly underneath it with rounded joins (filletRadius).
 *
 * notchOffsetY lifts the centre above the edge (for a hole shared across
 * the gap between a tab above and tabs below); notchOffset moves it past the
 * inner side edge for split corner notches. All the geometry is worked out
 * for a circle and then mapped by y -> y0 + squash * (y - y0), which keeps
 * every join tangent and the side lines vertical.
 *
 * A notch on the bottom edge is the same path flipped vertically (the
 * NotchedIsland component does that with notchEdge="bottom").
 */
export function buildNotchedIslandPath({
  width,
  height,
  notchSize,
  notchGap = 10,
  notchAlign = 'center',
  notchCenter,
  notchOffset = 0,
  notchOffsetY = 0,
  cornerRadius = 22,
  filletRadius = 10,
  strokeWidth = 2,
  notchSquash = 1,
}: NotchedIslandPathInput): NotchedIslandPathResult {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { path: '', cx: 0, cy: 0, notchRadius: 0, notchRadiusY: 0, notchDepth: 0, hasNotch: false }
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

  const R = notchSize > 0 ? notchSize / 2 + Math.max(0, notchGap) : 0
  const rf = Math.max(0, filletRadius)
  const v = Math.max(0, Number.isFinite(notchOffsetY) ? notchOffsetY : 0)
  const minEdgeMargin = 4
  const notchRadiusY = R * k
  const notchDepth = Math.max(0, (R - v) * k)
  const mapY = (y: number) => y0 + k * (y - y0)
  const cyCircle = y0 - v
  const notchArc = `A ${fmt(R)} ${fmt(notchRadiusY)} 0 0 0`
  const filletArc = `A ${fmt(rf)} ${fmt(rf * k)} 0 0 1`
  const ratio = R > 0 ? R / (R + rf) : 0
  const topTerm = (R + rf) * (R + rf) - (v + rf) * (v + rf)
  // Horizontal distance from the notch centre to where the top-edge fillet starts.
  const dxTop = R > v && topTerm > 0 ? Math.sqrt(topTerm) : 0
  const pt = (x: number, y: number) => `${fmt(x)} ${fmt(mapY(y))}`
  const result = (path: string, cx: number, hasNotch: boolean): NotchedIslandPathResult => ({
    path,
    cx,
    cy: mapY(cyCircle),
    notchRadius: R,
    notchRadiusY,
    notchDepth,
    hasNotch,
  })

  if (notchAlign === 'top-right' || notchAlign === 'top-left') {
    const h = Math.max(0, Number.isFinite(notchOffset) ? notchOffset : 0)
    const cx = notchAlign === 'top-right' ? x1 + h : x0 - h
    const sideTerm = (R + rf) * (R + rf) - (h + rf) * (h + rf)
    const canArc = R > h && R > v && sideTerm > 0 && dxTop > 0
    const dySide = canArc ? Math.sqrt(sideTerm) : 0

    const fitsHorizontal =
      canArc &&
      (notchAlign === 'top-right'
        ? cx - dxTop >= x0 + rc + minEdgeMargin
        : cx + dxTop <= x1 - rc - minEdgeMargin)
    const fitsVertical = canArc && mapY(cyCircle + dySide) <= y1 - rc - minEdgeMargin

    if (!fitsHorizontal || !fitsVertical) {
      return result(buildRoundedRectPath(x0, y0, x1, y1, rc), cx, false)
    }

    if (notchAlign === 'top-right') {
      const commands = [`M ${fmt(x0 + rc)} ${fmt(y0)}`, `L ${fmt(cx - dxTop)} ${fmt(y0)}`]
      if (rf > 0) commands.push(`${filletArc} ${pt(cx - ratio * dxTop, cyCircle + ratio * (v + rf))}`)
      commands.push(`${notchArc} ${pt(cx - ratio * (h + rf), cyCircle + ratio * dySide)}`)
      if (rf > 0) commands.push(`${filletArc} ${pt(x1, cyCircle + dySide)}`)
      commands.push(
        `L ${fmt(x1)} ${fmt(y1 - rc)}`,
        `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x1 - rc)} ${fmt(y1)}`,
        `L ${fmt(x0 + rc)} ${fmt(y1)}`,
        `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x0)} ${fmt(y1 - rc)}`,
        `L ${fmt(x0)} ${fmt(y0 + rc)}`,
        `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x0 + rc)} ${fmt(y0)}`,
        'Z',
      )
      return result(commands.join(' '), cx, true)
    }

    // notchAlign === 'top-left'
    const p4x = cx + dxTop
    const commands = [
      `M ${fmt(p4x)} ${fmt(y0)}`,
      `L ${fmt(x1 - rc)} ${fmt(y0)}`,
      `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x1)} ${fmt(y0 + rc)}`,
      `L ${fmt(x1)} ${fmt(y1 - rc)}`,
      `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x1 - rc)} ${fmt(y1)}`,
      `L ${fmt(x0 + rc)} ${fmt(y1)}`,
      `A ${fmt(rc)} ${fmt(rc)} 0 0 1 ${fmt(x0)} ${fmt(y1 - rc)}`,
      `L ${pt(x0, cyCircle + dySide)}`,
    ]
    if (rf > 0) commands.push(`${filletArc} ${pt(cx + ratio * (h + rf), cyCircle + ratio * dySide)}`)
    commands.push(`${notchArc} ${pt(cx + ratio * dxTop, cyCircle + ratio * (v + rf))}`)
    if (rf > 0) commands.push(`${filletArc} ${fmt(p4x)} ${fmt(y0)}`)
    commands.push('Z')
    return result(commands.join(' '), cx, true)
  }

  const dx = dxTop
  const minRequiredWidth = 2 * rc + 2 * dx + 2 * minEdgeMargin
  const fitsHorizontally = R > v && dx > 0 && innerW >= minRequiredWidth
  const fitsVertically = R > v && notchDepth < innerH - rc

  if (!fitsHorizontally || !fitsVertically) {
    const fallbackCx = notchAlign === 'start' ? Math.min(width / 2, x0 + rc + notchSize / 2) : width / 2
    return result(buildRoundedRectPath(x0, y0, x1, y1, rc), fallbackCx, false)
  }

  const minCx = x0 + rc + dx + minEdgeMargin
  const maxCx = x1 - rc - dx - minEdgeMargin
  const desiredCx =
    notchAlign === 'start'
      ? Math.max(minCx, typeof notchCenter === 'number' && Number.isFinite(notchCenter) ? notchCenter : 24 + R)
      : width / 2
  const cx = Math.min(maxCx, Math.max(minCx, desiredCx))
  const filletY = cyCircle + ratio * (v + rf)

  const commands = [`M ${fmt(x0 + rc)} ${fmt(y0)}`, `L ${fmt(cx - dx)} ${fmt(y0)}`]
  if (rf > 0) commands.push(`${filletArc} ${pt(cx - ratio * dx, filletY)}`)
  commands.push(`${notchArc} ${pt(cx + ratio * dx, filletY)}`)
  if (rf > 0) commands.push(`${filletArc} ${fmt(cx + dx)} ${fmt(y0)}`)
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
  return result(commands.join(' '), cx, true)
}

/**
 * The largest notch radius (round item radius plus gap) a centred notch can
 * have in a tab of the given width, with its centre notchOffsetY above the
 * edge. Same fit rule as buildNotchedIslandPath, horizontal only.
 */
export function maxNotchRadiusForWidth(
  width: number,
  notchOffsetY = 0,
  cornerRadius = 22,
  filletRadius = 10,
  strokeWidth = 2,
): number {
  if (!Number.isFinite(width) || width <= 0) return 0
  const inset = strokeWidth / 2
  const innerW = width - 2 * inset
  const rc = Math.max(0, Math.min(cornerRadius - inset, innerW / 2))
  const dx = (innerW - 2 * rc - 2 * 4) / 2
  if (dx <= 0) return 0
  const rf = Math.max(0, filletRadius)
  const v = Math.max(0, notchOffsetY)
  // dx^2 = (R + rf)^2 - (v + rf)^2, solved for R, less half a pixel of slack.
  return Math.max(0, Math.sqrt(dx * dx + (v + rf) * (v + rf)) - rf - 0.5)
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
