/**
 * Where Home's keys stand, worked out from the size of the window alone. Every key has its own place, and while Home is
 * shut they all wait behind the S in the middle, so opening it only moves them. All in CSS pixels.
 */
export interface KeyBox {
  x: number
  y: number
  w: number
  h: number
}

export interface HomeKeyPlaces {
  phone: boolean
  /** The S while Home is open, and how much larger it is, about its middle, while it waits in the centre. */
  logo: KeyBox
  logoRest: { x: number; y: number; scale: number }
  lead: KeyBox
  places: KeyBox[]
  recent: KeyBox[]
}

const between = (low: number, value: number, high: number) => Math.max(low, Math.min(value, high))

/** The S in the middle of the window while Home is shut. The welcome intro ends on the same size and place. */
export function restingLogoSize(width: number, height: number): number {
  return between(148, Math.min(width, height) * 0.24, 232)
}

/** A key's side shows this much of its height below its face. */
export const KEY_DEPTH = 0.075

export function placeHomeKeys(width: number, height: number, placeCount: number, recentCount: number): HomeKeyPlaces {
  const phone = width < 720
  const rest = restingLogoSize(width, height)
  const resting = (logo: KeyBox) => ({
    x: width / 2 - (logo.x + logo.w / 2),
    y: height / 2 - (logo.y + logo.h / 2),
    scale: rest / logo.w,
  })

  if (phone) {
    const gap = 12
    const w = Math.min(width - 32, 460)
    const left = (width - w) / 2
    const logoSize = between(64, height * 0.1, 92)
    const leadH = between(132, height * 0.21, 184)
    const placeH = between(84, height * 0.125, 112)
    const recentH = 66
    // As many of the last courses as there is room for under the rest.
    const fixed = logoSize * (1 + KEY_DEPTH) + leadH + placeH + gap * 3 + 8
    const room = Math.max(0, Math.floor((height - 76 - 24 - fixed) / (recentH + gap)))
    const rows = Math.min(recentCount, room, 3)
    const total = fixed + rows * (recentH + gap)
    let y = Math.max(68, 56 + (height - 56 - total) / 2)
    const logo = { x: (width - logoSize) / 2, y, w: logoSize, h: logoSize * (1 + KEY_DEPTH) }
    y += logo.h + gap + 8
    const lead = { x: left, y, w, h: leadH }
    y += leadH + gap
    const placeW = (w - gap * (placeCount - 1)) / placeCount
    const places = Array.from({ length: placeCount }, (_, i) => ({ x: left + i * (placeW + gap), y, w: placeW, h: placeH }))
    y += placeH + gap
    const recent = Array.from({ length: rows }, (_, i) => ({ x: left, y: y + i * (recentH + gap), w, h: recentH }))
    return { phone, logo, logoRest: resting(logo), lead, places, recent }
  }

  const gap = 14
  const leadWidths = 2.5
  const across = 1 + leadWidths + placeCount
  const unit = between(84, Math.min((width - 88 - gap * (placeCount + 1)) / across, height * 0.27), 260)
  const rowW = unit * across + gap * (placeCount + 1)
  const h = unit * (1 + KEY_DEPTH)
  const recentH = between(70, unit * 0.44, 108)
  const shown = Math.min(recentCount, rowW > 900 ? 4 : 3)
  const total = h + (shown ? gap + 4 + recentH : 0)
  const top = Math.max(76, (height - total) / 2)
  const left = (width - rowW) / 2
  const logo = { x: left, y: top, w: unit, h }
  const lead = { x: left + unit + gap, y: top, w: unit * leadWidths, h }
  const places = Array.from({ length: placeCount }, (_, i) => ({
    x: lead.x + lead.w + gap + i * (unit + gap),
    y: top,
    w: unit,
    h,
  }))
  const recentW = (rowW - gap * (Math.max(shown, 3) - 1)) / Math.max(shown, 3)
  const recent = Array.from({ length: shown }, (_, i) => ({
    x: left + i * (recentW + gap),
    y: top + h + gap + 4,
    w: recentW,
    h: recentH,
  }))
  return { phone, logo, logoRest: resting(logo), lead, places, recent }
}

export type Direction = 'left' | 'right' | 'up' | 'down'

/** The key an arrow leads to: the nearest one that way, counting a step to the side as further than a step ahead. */
export function keyTowards(boxes: readonly KeyBox[], from: number, way: Direction): number {
  const at = boxes[from]
  if (!at) return 0
  const middle = (box: KeyBox) => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 })
  const here = middle(at)
  let best = from
  let bestScore = Infinity
  boxes.forEach((box, index) => {
    if (index === from) return
    const there = middle(box)
    const dx = there.x - here.x
    const dy = there.y - here.y
    const along = way === 'left' ? -dx : way === 'right' ? dx : way === 'up' ? -dy : dy
    const sideways = Math.abs(way === 'left' || way === 'right' ? dy : dx)
    if (along < 8) return
    // Left and right stay in their own row.
    if ((way === 'left' || way === 'right') && sideways > Math.min(box.h, at.h) / 2) return
    const score = along + sideways * 2
    if (score < bestScore) {
      bestScore = score
      best = index
    }
  })
  return best
}
