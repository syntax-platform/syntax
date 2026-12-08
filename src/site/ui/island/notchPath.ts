export type NotchAlign = 'center' | 'start'

export interface NotchedIslandPathInput {
  width: number
  height: number
  notchSize: number
  notchGap?: number
  notchAlign?: NotchAlign
  /** Optional explicit x-coordinate (px from left edge) for the notch center when notchAlign="start". */
  notchCenter?: number
  cornerRadius?: number
  filletRadius?: number
  strokeWidth?: number
}

export interface NotchedIslandPathResult {
  path: string
  cx: number
  cy: number
  notchRadius: number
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
  cornerRadius = 22,
  filletRadius = 10,
  strokeWidth = 2,
}: NotchedIslandPathInput): NotchedIslandPathResult {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { path: '', cx: 0, cy: 0, notchRadius: 0, hasNotch: false }
  }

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
  const dx = notchRadius > 0 ? Math.sqrt(notchRadius * notchRadius + 2 * notchRadius * rf) : 0
  const minEdgeMargin = 4
  const minRequiredWidth = 2 * rc + 2 * dx + 2 * minEdgeMargin
  const fitsHorizontally = notchRadius > 0 && innerW >= minRequiredWidth
  const fitsVertically = notchRadius > 0 && notchRadius < innerH - rc

  if (!fitsHorizontally || !fitsVertically) {
    const fallbackCx = notchAlign === 'start' ? Math.min(width / 2, x0 + rc + notchSize / 2) : width / 2
    return {
      path: buildRoundedRectPath(x0, y0, x1, y1, rc),
      cx: fallbackCx,
      cy: y0,
      notchRadius,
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
  const p2y = y0 + ratio * rf
  const p3x = cx + ratio * dx
  const p3y = p2y

  const commands = [
    `M ${fmt(x0 + rc)} ${fmt(y0)}`,
    `L ${fmt(p1x)} ${fmt(y0)}`,
  ]

  if (rf > 0) {
    commands.push(`A ${fmt(rf)} ${fmt(rf)} 0 0 1 ${fmt(p2x)} ${fmt(p2y)}`)
  }

  commands.push(`A ${fmt(notchRadius)} ${fmt(notchRadius)} 0 0 0 ${fmt(p3x)} ${fmt(p3y)}`)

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
    notchRadius,
    hasNotch: true,
  }
}
