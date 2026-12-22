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
  /** Under the middle of the window, where the S just was, so pressing the same spot again opens the Library. */
  library: KeyBox
  places: KeyBox[]
  /** The lesson to go on with. */
  lead: KeyBox
  recent: KeyBox[]
}

const between = (low: number, value: number, high: number) => Math.max(low, Math.min(value, high))

/** The S in the middle of the window while Home is shut. The welcome intro ends on the same size and place. */
export function restingLogoSize(width: number, height: number): number {
  return between(148, Math.min(width, height) * 0.24, 232 * homeFit(width, height))
}

/** How much larger than a 1440 by 900 desk Home is drawn, so it fills a big screen as it fills a laptop. */
export function homeFit(width: number, height: number): number {
  return between(1, Math.min(width / 1440, height / 900), 2.4)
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

  /** Moves everything up as far as it takes for the Library's key to be under the middle of the window. */
  const underMiddle = (top: number, libraryTop: number, least: number) => Math.max(least, top - Math.max(0, libraryTop + 12 - height / 2))

  if (phone) {
    const gap = 12
    const w = Math.min(width - 32, 460)
    const left = (width - w) / 2
    const logoSize = between(64, height * 0.1, 92)
    const leadH = between(120, height * 0.18, 168)
    const libraryH = between(88, height * 0.13, 120)
    const placeH = between(64, height * 0.09, 84)
    const recentH = 66
    // As many of the last courses as there is room for under the rest.
    const fixed = logoSize * (1 + KEY_DEPTH) + leadH + libraryH + placeH + gap * 4 + 8
    const room = Math.max(0, Math.floor((height - 76 - 24 - fixed) / (recentH + gap)))
    const rows = Math.min(recentCount, room, 2)
    const total = fixed + rows * (recentH + gap)
    const beforeLibrary = logoSize * (1 + KEY_DEPTH) + gap + 8 + leadH + gap
    const start = Math.max(68, 56 + (height - 56 - total) / 2)
    let y = underMiddle(start, start + beforeLibrary, 68)
    const logo = { x: (width - logoSize) / 2, y, w: logoSize, h: logoSize * (1 + KEY_DEPTH) }
    y += logo.h + gap + 8
    const lead = { x: left, y, w, h: leadH }
    y += leadH + gap
    const library = { x: left, y, w, h: libraryH }
    y += libraryH + gap
    const placeW = (w - gap * (placeCount - 1)) / placeCount
    const places = Array.from({ length: placeCount }, (_, i) => ({ x: left + i * (placeW + gap), y, w: placeW, h: placeH }))
    y += placeH + gap
    const recent = Array.from({ length: rows }, (_, i) => ({ x: left, y: y + i * (recentH + gap), w, h: recentH }))
    return { phone, logo, logoRest: resting(logo), library, lead, places, recent }
  }

  // Two rows on one grid: the S, the Library and the places; under them the lesson to go on with, as wide as the S and
  // the Library, and the last courses, as wide as the places.
  const gap = 14
  const libraryWidths = 2.4
  const placeWidths = 1.1
  const across = 1 + libraryWidths + placeWidths * placeCount
  const unit = between(84, Math.min((width - 88 - gap * (placeCount + 1)) / across, height * 0.255), 268)
  const h = unit * (1 + KEY_DEPTH)
  const leadH = between(132, unit * 0.86, 224)
  const rowW = unit * across + gap * (placeCount + 1)
  const left = (width - rowW) / 2
  const top = Math.max(72, (height - h - gap - leadH) / 2)
  const logo = { x: left, y: top, w: unit, h }
  const library = { x: left + unit + gap, y: top, w: unit * libraryWidths, h }
  const placeW = unit * placeWidths
  const placesLeft = library.x + library.w + gap
  const places = Array.from({ length: placeCount }, (_, i) => ({ x: placesLeft + i * (placeW + gap), y: top, w: placeW, h }))
  const shown = Math.min(recentCount, 2)
  const below = top + h + gap
  const lead = { x: left, y: below, w: shown ? unit + gap + library.w : rowW, h: leadH }
  const recentH = (leadH - gap * (shown - 1)) / Math.max(1, shown)
  const recent = Array.from({ length: shown }, (_, i) => ({
    x: placesLeft,
    y: below + i * (recentH + gap),
    w: left + rowW - placesLeft,
    h: recentH,
  }))
  return { phone, logo, logoRest: resting(logo), library, lead, places, recent }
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
