// Where every card, pocket, heading and pile stands, worked out from the width alone (build-1.md, 1). Plain
// arithmetic with look-1.md's numbers, tested without a browser. The card's and pocket's sizes are in one place,
// `sizesFor`, so the tall card the owner asked for changes them there and nowhere else.

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Sizes {
  phone: boolean
  /** The card, 5 wide to 7 high: its picture's window in the top half, its words in the bottom half. */
  cardW: number
  cardH: number
  /** The picture's window, 6 px in from the card's top and sides, down to its middle line. */
  pictureH: number
  cardGapX: number
  cardGapY: number
  cardColumns: number
  pocketW: number
  pocketH: number
  pocketGap: number
  pocketColumns: number
  /** The band above each row of pockets, for a school's heading (look-1.md 4.1). */
  band: number
}

const PHONE_BELOW = 640

/** Cards in a row on a desk (look-1.md 3): 6 at a full width, 5 from 840 to 999 of content, 4 from 640 to 839. */
function deskColumns(width: number): number {
  if (width >= 1000) return 6
  if (width >= 840) return 5
  if (width >= 640) return 4
  return 3
}

/** look-1.md 3 and 4 for a content width and the window's height: 170 x 238 cards at 1100, 173 x 242 at 390. */
export function sizesFor(width: number, windowWidth: number, windowHeight: number): Sizes {
  const phone = windowWidth < PHONE_BELOW
  const cardGapX = phone ? 12 : 16
  const cardColumns = phone ? 2 : deskColumns(width)
  const cardW = (width - cardGapX * (cardColumns - 1)) / cardColumns
  const cardH = Math.round((cardW * 7) / 5)
  const pictureH = Math.round(cardH / 2 - 6)
  const pocketGap = phone ? 12 : 20
  const pocketColumns = phone ? 2 : Math.max(2, Math.floor((width + pocketGap) / (260 + pocketGap)))
  const pocketW = (width - pocketGap * (pocketColumns - 1)) / pocketColumns
  // A 320 phone's pockets are a little taller, for their narrower fronts' words.
  const pocketH = phone ? (width < 300 ? 196 : 190) : Math.min(236, Math.max(196, (windowHeight - 268) / 2))
  return { phone, cardW, cardH, pictureH, cardGapX, cardGapY: phone ? 16 : 24, cardColumns, pocketW, pocketH, pocketGap, pocketColumns, band: 34 }
}

// ---- The wall ----

export interface WallLayout {
  cards: Map<string, Rect>
  /** Where the pile of finished cards stands, when there is one. */
  pile: Rect | null
  height: number
}

/** An even wall: every card the same size, in reading order, then the pile in the next free place. */
export function wallLayout(ids: readonly string[], sizes: Sizes, withPile: boolean): WallLayout {
  const cards = new Map<string, Rect>()
  const at = (index: number): Rect => ({
    x: (index % sizes.cardColumns) * (sizes.cardW + sizes.cardGapX),
    y: Math.floor(index / sizes.cardColumns) * (sizes.cardH + sizes.cardGapY),
    w: sizes.cardW,
    h: sizes.cardH,
  })
  ids.forEach((id, index) => cards.set(id, at(index)))
  const count = ids.length + (withPile ? 1 : 0)
  const rows = Math.ceil(count / sizes.cardColumns)
  return {
    cards,
    pile: withPile ? at(ids.length) : null,
    height: rows === 0 ? 0 : rows * sizes.cardH + (rows - 1) * sizes.cardGapY,
  }
}

/** A school's wall ordered By Class: each class starts a row under its own small heading (piece-1-library.md 6.2). */
export function sectionedWallLayout(
  sections: readonly { key: string; ids: readonly string[] }[],
  sizes: Sizes,
  headingH = 40,
): WallLayout & { headings: Map<string, Rect & { bottom: number }> } {
  const cards = new Map<string, Rect>()
  const headings = new Map<string, Rect & { bottom: number }>()
  let y = 0
  for (const section of sections) {
    const top = y
    y += headingH
    const part = wallLayout(section.ids, sizes, false)
    for (const [id, rect] of part.cards) cards.set(id, { ...rect, y: rect.y + y })
    y += part.height + sizes.cardGapY + 8
    headings.set(section.key, { x: 0, y: top, w: sizes.cardColumns * (sizes.cardW + sizes.cardGapX) - sizes.cardGapX, h: headingH, bottom: y - sizes.cardGapY - 8 })
  }
  return { cards, pile: null, headings, height: Math.max(0, y - sizes.cardGapY - 8) }
}

// ---- Classes ----

export interface PocketGroup {
  key: string
  /** The words of the heading, or none (Other Courses). */
  heading: string | null
  pockets: readonly string[]
}

export interface ClassesLayout {
  pockets: Map<string, Rect>
  /** Each group's heading, over its first pocket and as wide as the group's part of that row. */
  headings: Map<string, Rect>
  height: number
}

/**
 * One grid of pockets (piece-1-library.md 5.1): a heading sits above its group's first pocket, and the next group
 * starts in the next free place on the same row, so three schools do not cost three half-empty rows.
 */
export function classesLayout(groups: readonly PocketGroup[], sizes: Sizes, top = 0): ClassesLayout {
  const pockets = new Map<string, Rect>()
  const headings = new Map<string, Rect>()
  const rowH = sizes.band + sizes.pocketH + sizes.pocketGap
  const colX = (col: number) => col * (sizes.pocketW + sizes.pocketGap)
  let index = 0
  for (const group of groups) {
    group.pockets.forEach((id, n) => {
      const col = index % sizes.pocketColumns
      const row = Math.floor(index / sizes.pocketColumns)
      const y = top + row * rowH
      pockets.set(id, { x: colX(col), y: y + sizes.band, w: sizes.pocketW, h: sizes.pocketH })
      if (n === 0 && group.heading !== null) {
        const inRow = Math.min(group.pockets.length, sizes.pocketColumns - col)
        headings.set(group.key, { x: colX(col), y, w: inRow * (sizes.pocketW + sizes.pocketGap) - sizes.pocketGap, h: sizes.band })
      }
      index += 1
    })
  }
  const rows = Math.ceil(index / sizes.pocketColumns)
  return { pockets, headings, height: rows === 0 ? 0 : rows * rowH - sizes.pocketGap }
}

// ---- A card inside a pocket ----

export interface Pose {
  x: number
  y: number
  scale: number
  rotate: number
  opacity: number
}

/** How much of a card stands above the pocket's lip: its picture, never its words (look-1.md 4). */
export const ABOVE_LIP = 0.38

/**
 * Where a pocket's card stands (look-1.md 4): deep in the pocket like fries in a carton, half the pocket wide, only
 * its top 38% above the lip. The first three are fanned, each turned about the point where it meets the lip; the rest
 * are inside, lower down, unseen. With fewer than three the fan is centred, so the back never shows a hole.
 */
export function pocketCardPose(pocket: Rect, rank: number, shown: number, sizes: Sizes): Pose {
  const scale = (pocket.w * 0.5) / sizes.cardW
  const w = sizes.cardW * scale
  const h = sizes.cardH * scale
  const side = sizes.phone ? 6 : 8
  const fans: Record<number, { at: number[]; down: number[]; turn: number[] }> = {
    1: { at: [0], down: [0], turn: [0] },
    2: { at: [-0.12, 0.12], down: [4, 4], turn: [-4, 4] },
    3: { at: [-0.22, 0, 0.22], down: [side, 0, side], turn: [-6, 0, 6] },
  }
  const fan = fans[Math.min(3, Math.max(1, shown))]!
  // The front, and so the lip, begins at 40% of the pocket's height.
  const lip = pocket.y + pocket.h * 0.4
  const top = lip - h * ABOVE_LIP
  if (rank < Math.min(3, shown)) {
    // A pose turns about the card's middle; turning about the lip instead moves the middle by this much.
    const turn = (fan.turn[rank]! * Math.PI) / 180
    const below = h * (0.5 - ABOVE_LIP)
    return {
      x: pocket.x + pocket.w / 2 + pocket.w * fan.at[rank]! - w / 2 - below * Math.sin(turn),
      y: top + fan.down[rank]! + below * (Math.cos(turn) - 1),
      scale,
      rotate: fan.turn[rank]!,
      opacity: 1,
    }
  }
  return { x: pocket.x + (pocket.w - w) / 2, y: top + h * 0.3, scale, rotate: 0, opacity: 0 }
}

const PILE_TURNS = [-4, 3, -2, 5, -3]

/** Where a finished card stands in the pile (look-1.md 6.5): at most five show, each 3 right and 5 up. */
export function pileCardPose(pile: Rect, rank: number, sizes: Sizes): Pose {
  const scale = 0.94
  const shown = Math.min(rank, 4)
  return {
    x: pile.x + (pile.w - sizes.cardW * scale) / 2 + shown * 3,
    y: pile.y + 10 - shown * 5,
    scale,
    rotate: PILE_TURNS[shown]!,
    opacity: rank < 5 ? 1 : 0,
  }
}

export function rectPose(rect: Rect): Pose {
  return { x: rect.x, y: rect.y, scale: 1, rotate: 0, opacity: 1 }
}
