// Draws a scene and moves everything to it (build-1.md, 2 and 3). Every card is one element for the life of the tab,
// in one layer, placed by transform alone; pockets have a back under the cards and a front over them. A press reads
// the page once (where the stage is, how tall the window is), works out every target, then starts every move.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, Pin, Sparkles } from 'lucide-react'
import { EASE_IN, EASE_OUT, Flight, THROWN, type Curve } from './flight'
import type { PocketView } from './faces'
import type { Pose, Sizes } from './layout'
import { PocketBack, PocketFront, SchoolMark } from './Pocket'
import type { LayerCard, Scene, SceneCard, ScenePocket } from './scene'
import { cardColours, ShelfCard } from './ShelfCard'

export interface StageProps {
  scene: Scene
  layer: readonly LayerCard[]
  pockets: ReadonlyMap<string, PocketView>
  /** Every pocket's place in Classes, on every face, so a pocket can arrive and leave. */
  pocketSlots: readonly ScenePocket[]
  sizes: Sizes
  reduced: boolean
  onOpenCard: (key: string) => void
  onOpenPocket: (id: string) => void
  /** The open three dots' rows, and which pocket they are for. */
  menu: { id: string; rows: ReactNode } | null
  onPocketMenu: (id: string | null) => void
  onOpenSchool: (id: string) => void
  onTogglePast: () => void
  onPressPile: () => void
}

type Change = 'place' | 'gather' | 'spread' | 'open' | 'close' | 'glide'

function changeOf(from: Scene['kind'] | null, to: Scene['kind']): Change {
  if (from === null) return 'place'
  if (to === 'classes' && from === 'wall') return 'gather'
  if (to === 'wall' && from === 'classes') return 'spread'
  if (to === 'class' && from === 'classes') return 'open'
  if (to === 'classes' && from === 'class') return 'close'
  return 'glide'
}

const lower = (pose: Pose, by: number, opacity = 0): Pose => ({ ...pose, y: pose.y + by, opacity })

/** The drop into a pocket after a card is carried above it, and the rise out of it before it flies (look-1.md 6.1, 6.2). */
const DROP: Curve = [0.45, 0, 0.25, 1]
const RISE: Curve = [0.3, 0, 0.4, 1]
const CARRY = 520

/** The pile's pill sits on its top card's bottom half, at 72% of its height (look-1.md 6.5; poses in layout.ts). */
function pillPlace(count: number, w: number, h: number) {
  const up = Math.min(count, 5) - 1
  return { left: w / 2 + 3 * up, top: 10 - 5 * up + h * 0.94 * 0.72 }
}

export function Stage({ scene, layer, pockets, pocketSlots, sizes, reduced, onOpenCard, onOpenPocket, menu, onPocketMenu, onOpenSchool, onTogglePast, onPressPile }: StageProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const flight = useMemo(() => new Flight(), [])
  const elements = useRef(new Map<string, HTMLElement>())
  const refs = useRef(new Map<string, (el: HTMLElement | null) => void>())
  const previous = useRef<Scene | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)

  const refFor = useCallback((key: string) => {
    let ref = refs.current.get(key)
    if (!ref) {
      ref = (el: HTMLElement | null) => {
        if (el) elements.current.set(key, el)
        else {
          elements.current.delete(key)
          flight.forget(key)
        }
      }
      refs.current.set(key, ref)
    }
    return ref
  }, [flight])

  const cardSize = { w: sizes.cardW, h: sizes.cardH }

  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const before = previous.current
    previous.current = scene
    const change = changeOf(before?.kind ?? null, scene.kind)
    // The one read of a press: where the stage is on screen. Nothing is read after the first write.
    const top = stage.getBoundingClientRect().top
    const margin = 200
    const seenFrom = -top - margin
    const seenTo = -top + window.innerHeight + margin
    const onScreen = (pose: Pose | undefined) => pose !== undefined && pose.y + sizes.cardH > seenFrom && pose.y < seenTo
    const turning = flight.isMoving()
    const fly = change !== 'place'
    const fade = reduced ? 160 : undefined

    let arriving = 0
    const above = sizes.phone ? 20 : 32
    const rise = sizes.phone ? 30 : 48
    const stagger = (order: number, rank: number) => Math.min(300, 35 * order + 12 * Math.min(rank, 6))
    for (const card of layer) {
      const el = elements.current.get(card.key)
      if (!el) continue
      const from = flight.poseAt(card.key)
      const target: SceneCard | undefined = scene.cards.get(card.key)
      const leaving = !target
      const to: Pose = target?.pose ?? (from ? { ...from, scale: from.scale * 0.92, opacity: 0 } : { x: 0, y: 0, scale: 0.92, rotate: 0, opacity: 0 })
      const visibleBefore = from !== undefined && from.opacity > 0.02
      const flies = fly && (onScreen(from) || onScreen(to)) && (visibleBefore || to.opacity > 0.02)
      if (!flies) {
        flight.move(card.key, el, cardSize, to, { fly: false })
        continue
      }
      if (fade !== undefined) {
        flight.move(card.key, el, cardSize, to, { fly: true, fadeOnly: fade })
        continue
      }
      if (leaving) {
        flight.move(card.key, el, cardSize, to, { fly: true, duration: 220, curve: EASE_OUT })
        continue
      }
      const was = before?.cards.get(card.key)
      if (!turning && from && was?.mode === 'pocket' && target.mode !== 'pocket') {
        // Out of a pocket: up first, then thrown to its place; a card hidden inside shows as it comes out.
        const delay = change === 'open' ? Math.min(400, 60 + 20 * target.rank) : stagger(was.order, was.rank)
        const via = { pose: { ...from, y: from.y - rise, opacity: 1 }, at: 0.22, curve: THROWN }
        flight.move(card.key, el, cardSize, to, { fly: true, delay, duration: CARRY, curve: RISE, via })
        continue
      }
      if (!turning && visibleBefore && target.mode === 'pocket' && was?.mode !== 'pocket') {
        // Into a pocket: carried to just above its place, then dropped in; a card past the third fades as it lands.
        const via = { pose: { ...to, y: to.y - above, opacity: 1 }, at: 0.6, curve: DROP }
        flight.move(card.key, el, cardSize, to, { fly: true, delay: stagger(target.order, target.rank), duration: CARRY, curve: THROWN, via })
        continue
      }
      if (!visibleBefore) {
        // Arriving: rises 16 px and fades in (look-1.md 6.4); a card that was in no pocket comes up from inside it.
        flight.move(card.key, el, cardSize, lower(to, 16), { fly: false })
        const delay = turning ? 0 : Math.min(320, 120 + 14 * arriving++)
        flight.move(card.key, el, cardSize, to, { fly: true, delay, duration: 320, curve: THROWN })
        continue
      }
      flight.move(card.key, el, cardSize, to, { fly: true, duration: turning ? 380 : 480, curve: THROWN })
    }

    // The pockets: in Classes they arrive class by class, each just behind its cards; elsewhere they leave.
    const inClasses = scene.kind === 'classes'
    for (const pocket of pocketSlots) {
      const back = elements.current.get(`back:${pocket.id}`)
      const front = elements.current.get(`front:${pocket.id}`)
      const shown = inClasses && pocket.shown
      const backPose: Pose = { x: pocket.rect.x, y: pocket.rect.y + pocket.rect.h * 0.16, scale: 1, rotate: 0, opacity: shown ? 1 : 0 }
      const frontPose: Pose = { x: pocket.rect.x, y: pocket.rect.y + pocket.rect.h * 0.4, scale: 1, rotate: 0, opacity: shown ? 1 : 0 }
      const backSize = { w: pocket.rect.w, h: pocket.rect.h * 0.84 }
      const frontSize = { w: pocket.rect.w, h: pocket.rect.h * 0.6 }
      const wasShown = (flight.poseAt(`front:${pocket.id}`)?.opacity ?? 0) > 0.02
      // Back and front arrive together from 120 + 35 ms a pocket, the front solid by 15% of its time so cards drop in
      // behind something; when cards spread they stay until their cards are out, then drop (look-1.md 6.1, 6.2).
      for (const [key, el, pose, size, rise, time, opaqueBy] of [
        [`back:${pocket.id}`, back, backPose, backSize, 18, 240, 0.3],
        [`front:${pocket.id}`, front, frontPose, frontSize, 28, 300, 0.15],
      ] as const) {
        if (!el) continue
        if (!fly || !(onScreen(pose) || onScreen(flight.poseAt(key)))) {
          flight.move(key, el, size, shown ? pose : lower(pose, rise), { fly: false })
        } else if (fade !== undefined) {
          flight.move(key, el, size, pose, { fly: true, fadeOnly: fade })
        } else if (shown && !wasShown) {
          flight.move(key, el, size, lower(pose, rise), { fly: false })
          const delay = turning ? 0 : 120 + 35 * pocket.order
          flight.move(key, el, size, pose, { fly: true, delay, duration: time, curve: THROWN, opaqueBy })
        } else if (!shown) {
          const delay = turning || change !== 'spread' ? 0 : 360 + 35 * pocket.order
          flight.move(key, el, size, lower(pose, 28), { fly: true, delay, duration: change === 'spread' ? 140 : 180, curve: EASE_IN })
        } else {
          flight.move(key, el, size, pose, { fly: true, duration: 480, curve: THROWN })
        }
      }
    }
  }, [scene, layer, pocketSlots, sizes, reduced, flight]) // eslint-disable-line react-hooks/exhaustive-deps

  // Pointing at a pocket lifts its three cards by 8% of a card's height, one after another, so the whole picture shows
  // and never the words (look-1.md 4); letting go drops them together.
  useEffect(() => {
    if (scene.kind !== 'classes' || reduced || flight.isMoving()) return
    for (const card of scene.cards.values()) {
      if (card.rank >= 3) continue
      const el = elements.current.get(card.key)
      if (!el) continue
      const pocket = [...pockets.values()].find(view => view.cards[card.rank] === card.key)
      const lifted = pocket !== undefined && pocket.id === hovered
      flight.move(card.key, el, cardSize, lifted ? { ...card.pose, y: card.pose.y - sizes.cardH * card.pose.scale * 0.08 } : card.pose, {
        fly: true,
        delay: lifted ? card.rank * 30 : 0,
        duration: 260,
        curve: EASE_OUT,
      })
    }
  }, [hovered]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={stageRef} className="sx-shelf-stage" style={{ height: scene.height }} data-testid="library-stage" data-face={scene.kind}>
      {scene.headings.map(heading =>
        heading.bottom !== undefined ? (
          <div key={heading.key} className="sx-shelf-section" style={{ top: heading.rect.y, height: heading.bottom - heading.rect.y }}>
            <h2 className="sx-shelf-section-title">{heading.label}</h2>
          </div>
        ) : (
          <div
            key={heading.key}
            className="sx-shelf-heading"
            style={{ transform: `translate3d(${heading.rect.x}px, ${heading.rect.y}px, 0)`, width: heading.rect.w, height: heading.rect.h }}
          >
            {heading.school ? (
              <button type="button" className="sx-shelf-heading-words" onClick={() => onOpenSchool(heading.school!)}>
                <SchoolMark mark={heading.mark ?? 'shield'} size={20} />
                <span>{heading.label}</span>
              </button>
            ) : (
              <span className="sx-shelf-heading-words">
                {heading.key === 'pinned' ? <Pin size={16} aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />}
                <span>{heading.label}</span>
              </span>
            )}
          </div>
        ),
      )}

      {pocketSlots.map(pocket => {
        const view = pockets.get(pocket.id)
        if (!view) return null
        return <PocketBack key={`back:${pocket.id}`} ref={refFor(`back:${pocket.id}`)} view={view} width={pocket.rect.w} height={pocket.rect.h * 0.84} />
      })}

      {scene.pile && scene.pile.count < 3 && (
        <span
          className="sx-shelf-pile-backs"
          style={{
            ...cardColours(layer.find(card => card.key === scene.pile!.top)?.course?.hue),
            left: scene.pile.rect.x,
            top: scene.pile.rect.y,
            width: scene.pile.rect.w,
            height: sizes.cardH,
          }}
          aria-hidden="true"
        >
          <span className="sx-shelf-pile-edge" data-edge="2" />
          <span className="sx-shelf-pile-edge" data-edge="1" />
        </span>
      )}

      {layer.map(card => {
        const target = scene.cards.get(card.key)
        return (
          <div key={card.key} className="sx-shelf-card-slot" style={{ zIndex: target?.z ?? 1 }}>
            <ShelfCard
              ref={refFor(card.key)}
              {...(card.course ? { course: card.course } : {})}
              {...(card.work ? { work: card.work } : {})}
              mode={target?.mode ?? 'away'}
              {...(target?.second ? { secondLine: target.second } : {})}
              width={sizes.cardW}
              height={sizes.cardH}
              pictureHeight={sizes.pictureH}
              onOpen={onOpenCard}
            />
          </div>
        )
      })}

      {pocketSlots.map(pocket => {
        const view = pockets.get(pocket.id)
        if (!view) return null
        return (
          <PocketFront
            key={`front:${pocket.id}`}
            ref={refFor(`front:${pocket.id}`)}
            view={view}
            width={pocket.rect.w}
            height={pocket.rect.h}
            shown={scene.kind === 'classes' && pocket.shown}
            onOpen={onOpenPocket}
            menu={menu?.id === pocket.id ? menu.rows : null}
            onMenu={onPocketMenu}
            onHover={setHovered}
          />
        )
      })}

      {scene.pile && (
        <button
          type="button"
          className="sx-shelf-pile"
          style={{ transform: `translate3d(${scene.pile.rect.x}px, ${scene.pile.rect.y}px, 0)`, width: scene.pile.rect.w, height: sizes.cardH }}
          onClick={onPressPile}
          aria-label={`Show ${scene.pile.count} finished ${scene.pile.count === 1 ? 'course' : 'courses'}`}
          data-testid="library-pile"
        >
          <span className="sx-shelf-pile-pill" style={pillPlace(scene.pile.count, scene.pile.rect.w, sizes.cardH)}>
            {scene.pile.count} Finished
          </span>
        </button>
      )}

      {scene.pastLine && (
        <button
          type="button"
          className="sx-shelf-past-line"
          style={{ transform: `translate3d(0, ${scene.pastLine.y}px, 0)` }}
          aria-expanded={scene.pastLine.open}
          onClick={onTogglePast}
          data-testid="library-past-classes"
        >
          <span>Past Classes</span>
          <ChevronDown size={18} aria-hidden="true" data-open={scene.pastLine.open || undefined} />
        </button>
      )}
    </div>
  )
}
