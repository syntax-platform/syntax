// Joins what a face holds (faces.ts) and where things stand (layout.ts) into one scene: every card's pose, every
// pocket's rectangle, the headings and the pile. The stage draws a scene and the flight moves to it.
import type { ClassesView, ClassFace, WorkCard } from './faces'
import {
  classesLayout,
  pileCardPose,
  pocketCardPose,
  rectPose,
  sectionedWallLayout,
  wallLayout,
  type Pose,
  type Rect,
  type Sizes,
} from './layout'
import type { CardMode } from './ShelfCard'
import type { ShelfCourse } from './shelfData'

export interface SceneCard {
  key: string
  pose: Pose
  mode: CardMode
  z: number
  /** For the class-by-class stagger (look-1.md 6.1): the pocket's place on the page and the card's in it. */
  order: number
  rank: number
  second?: string
}

export interface ScenePocket {
  id: string
  rect: Rect
  order: number
  shown: boolean
}

export interface SceneHeading {
  key: string
  label: string
  rect: Rect
  /** Set for a school's heading in Classes, which opens its library; and for a class's sticky heading. */
  school?: string
  mark?: string
  /** A sticky heading's section ends here, so it stays at the top while its cards scroll. */
  bottom?: number
}

export interface Scene {
  kind: 'classes' | 'wall' | 'class'
  cards: Map<string, SceneCard>
  pockets: ScenePocket[]
  headings: SceneHeading[]
  /** The pile, and the key of its top card, whose colour its blank backs take. */
  pile: { rect: Rect; count: number; top: string } | null
  pastLine: { y: number; open: boolean; count: number } | null
  height: number
}

const PAST_LINE = 48

export function classesScene(view: ClassesView, sizes: Sizes, pastOpen: boolean, schoolMarks: ReadonlyMap<string, string>): Scene {
  const layout = classesLayout(view.groups, sizes)
  const pockets: ScenePocket[] = []
  const rects = new Map(layout.pockets)
  let height = layout.height
  let pastLine: Scene['pastLine'] = null
  if (view.past) {
    const y = height + 24
    pastLine = { y, open: pastOpen, count: view.past.pockets.length }
    const past = classesLayout([view.past], sizes, y + PAST_LINE + 8)
    for (const [id, rect] of past.pockets) rects.set(id, rect)
    height = pastOpen ? y + PAST_LINE + 8 + past.height : y + PAST_LINE
  }
  let order = 0
  for (const [id, rect] of rects) {
    const pocket = view.pockets.get(id)
    pockets.push({ id, rect, order: order++, shown: !pocket?.past || pastOpen })
  }
  const cards = new Map<string, SceneCard>()
  for (const [key, home] of view.homes) {
    const rect = rects.get(home.pocket)
    const pocket = view.pockets.get(home.pocket)
    if (!rect || !pocket) continue
    const shown = Math.min(3, pocket.cards.length)
    const pose = pocketCardPose(rect, home.rank, shown, sizes)
    const visible = !pocket.past || pastOpen
    cards.set(key, {
      key,
      pose: visible ? pose : { ...pose, opacity: 0 },
      mode: 'pocket',
      // The middle of three stands in front (look-1.md 4).
      z: 10 + (shown === 3 ? [1, 3, 2][home.rank] ?? 0 : home.rank < 3 ? home.rank + 1 : 0),
      order: home.order,
      rank: home.rank,
    })
  }
  const headings: SceneHeading[] = []
  for (const group of view.groups) {
    const rect = layout.headings.get(group.key)
    if (!rect || !group.heading) continue
    const school = group.key.startsWith('school:') ? group.key.slice('school:'.length) : undefined
    headings.push({
      key: group.key,
      label: group.heading,
      rect,
      ...(school ? { school, mark: schoolMarks.get(school) ?? 'shield' } : {}),
    })
  }
  return { kind: 'classes', cards, pockets, headings, pile: null, pastLine, height }
}

/** Your Library or a school's: an even wall, then the pile. Headed sections when a school is ordered By Class. */
export function wallScene(
  ids: readonly string[],
  pile: readonly string[],
  sizes: Sizes,
  options: { sections?: { key: string; title: string; ids: string[] }[]; seconds?: ReadonlyMap<string, string> } = {},
): Scene {
  const cards = new Map<string, SceneCard>()
  const headings: SceneHeading[] = []
  let pileRect: Rect | null = null
  let height: number
  if (options.sections) {
    const layout = sectionedWallLayout(options.sections, sizes)
    for (const section of options.sections) {
      const rect = layout.headings.get(section.key)!
      headings.push({ key: `section:${section.key}`, label: section.title, rect, bottom: rect.bottom })
    }
    layout.cards.forEach((rect, key) => cards.set(key, { key, pose: rectPose(rect), mode: 'wall', z: 5, order: 0, rank: cards.size }))
    height = layout.height
  } else {
    const layout = wallLayout(ids, sizes, pile.length > 0)
    ids.forEach((key, rank) => {
      const second = options.seconds?.get(key)
      cards.set(key, { key, pose: rectPose(layout.cards.get(key)!), mode: 'wall', z: 5, order: 0, rank, ...(second ? { second } : {}) })
    })
    pileRect = layout.pile
    if (pileRect) {
      const rect = pileRect
      const count = pile.length
      pile.forEach((key, index) => {
        // The newest finished on top: it was the last in the order, so it lies last.
        const rank = Math.min(count, 5) - 1 - index
        cards.set(key, { key, pose: index < 5 ? pileCardPose(rect, rank, sizes) : { ...pileCardPose(rect, 0, sizes), opacity: 0 }, mode: 'pile', z: 6 + Math.max(0, rank), order: 0, rank: index })
      })
    }
    height = layout.height
  }
  return { kind: 'wall', cards, pockets: [], headings, pile: pileRect && pile[0] ? { rect: pileRect, count: pile.length, top: pile[0] } : null, pastLine: null, height }
}

export function classScene(face: ClassFace, sizes: Sizes): Scene {
  const sections = face.topics.map(topic => ({ key: topic.key, title: topic.title, ids: topic.ids }))
  const scene = wallScene([], [], sizes, { sections })
  for (const card of scene.cards.values()) {
    const day = face.days.get(card.key)
    if (day) card.second = day
  }
  return { ...scene, kind: 'class' }
}

/** The cards of the layer: every course that is somewhere on the tab, and the work cards of the faces seen. */
export interface LayerCard {
  key: string
  course?: ShelfCourse
  work?: WorkCard
}
