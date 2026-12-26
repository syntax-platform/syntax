// A whole drawing: what has a place on one scale, and the parts that need none, one under the other.
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { beginDoing, isTrue, lightsOn, partsOf, rangesOf, tapsOf, worthOf, type Beside, type Block, type Doing, type Picture, type Placed, type Said, type Thing } from '@syntax-platform/course'
import type { AnswerLook } from '../../../course/pageTypes'
import '../figures/hand.css'
import { oneEach, type Picks } from '../choose-many/pick'
import './drawing.css'
import { BlockView, shopWide } from './Blocks'
import { CALM, clamp, QUICK, useDrawn, useSheet, type Numbers } from './hand'
import { Scene, type PartProps } from './Scene'
import { isPlaced, tallestOf } from './laid'
import { holdsLit, quietly } from './light'

type Section = { placed: Placed[] } | { block: Block } | { beside: Beside }
/** Things with a place that follow one another are one scene. */
function sectionsOf(draw: readonly Thing[]): Section[] {
  const out: Section[] = []
  for (const thing of draw) {
    const last = out.at(-1)
    if (isPlaced(thing)) { if (last && 'placed' in last) last.placed.push(thing); else out.push({ placed: [thing] }) }
    else out.push(thing.type === 'beside' ? { beside: thing } : { block: thing as Block })
  }
  return out
}
/** Room in height that a part asks for, beside the others. A card and a line of maths are as tall as they are. */
const SHARE: Record<Block['type'], number> = { row: 1, bars: 1.3, balance: 2.6, beam: 2.6, table: 2, card: 0, sum: 0 }
const shareOf = (section: Section): number => ('placed' in section ? 2.6 : 'block' in section ? SHARE[section.block.type] : Math.max(...section.beside.draw.map(one => SHARE[one.type])))
const tallOf = (block: Block, phone: boolean, tight: boolean): number => (block.type === 'card' && block.looks === 'shop' ? (tight ? 88 : phone ? 138 : 184) : block.type === 'card' ? (block.title ? 44 : 16) + block.lines.length * (phone ? 32 : 40) + 20 : block.type === 'sum' ? (phone ? 44 : 60) : 0)
const fixedOf = (section: Section, phone: boolean, tight: boolean): number => ('block' in section ? tallOf(section.block, phone, tight) : 'beside' in section ? Math.max(...section.beside.draw.map(one => tight && one.type === 'card' && one.looks === 'shop' ? 92 : tallOf(one as Block, phone, false))) : 0)

const squash = (text: string) => text.replace(/[\s()]/g, '')

/** How much smaller all of it is drawn where it asks for more room than there is, so that nothing ever lies on anything else. */
function useSmaller(sheet: { w: number; h: number } | null, picture: Picture, state: string) {
  const all = useRef<HTMLDivElement>(null)
  const room = sheet && `${sheet.w} ${sheet.h}`
  const [now, setNow] = useState({ room, picture, small: 1 })
  const small = now.room === room && now.picture === picture ? now.small : 1
  useLayoutEffect(() => {
    const box = all.current
    if (!sheet || !box) return
    const parts = [...box.children] as HTMLElement[]
    const tall = parts.reduce((sum, one) => sum + one.offsetHeight, (parts.length - 1) * (parseFloat(getComputedStyle(box).rowGap) || 0))
    const long = Math.max(1, ...[...box.querySelectorAll<HTMLElement>('.d-prices p, .d-sum')].map(line => (line.clientWidth ? line.scrollWidth / line.clientWidth : 1)))
    const over = Math.max((tall * small) / sheet.h, long)
    if (over > 1.01 && small > LEAST) setNow({ room, picture, small: Math.max(LEAST, small / over) })
  }, [room, picture, small, state])
  return [all, small] as const
}
const LEAST = 0.45

export interface DrawingViewProps {
  picture: Picture
  doing: Doing
  look: AnswerLook
  said?: Said
  /** What is moved and tapped cannot be moved any more. */
  locked: boolean
  onDo(doing: Doing): void
  /** What the sentence being read beside it speaks of. Left out where there are none. */
  lit?: { on: string; nth?: number } | null
  cue?: () => void
  /** The answers under it. Where its named shapes are those answers one for one, they are marked and pressed as they are. */
  pick?: Picks
}

export function DrawingView({ picture, doing, look, said = null, locked, onDo, cue, lit, pick }: DrawingViewProps) {
  const [ref, sheet] = useSheet()
  const sections = useMemo(() => sectionsOf(picture.draw), [picture])
  const names = useMemo(() => rangesOf(picture).map(([name]) => name), [picture])
  const numbers = Object.fromEntries(names.map(name => [name, doing[name] as number])) as Numbers
  // What an answer says comes into the drawing the way something is put in, not all at once.
  const { drawn, hold, release } = useDrawn(numbers, look === 'shown' ? CALM : QUICK)
  const [all, small] = useSmaller(sheet, picture, `${look}${said}`)
  const phone = (sheet?.w ?? 900) < 560
  const scene = sections.length === 1 && 'placed' in sections[0]! ? sections[0].placed : null
  const tallest = useMemo(() => (scene && sheet?.w ? tallestOf(scene, picture, sheet.w) : null), [scene, picture, sheet?.w])
  useLayoutEffect(() => {
    const view = ref.current?.closest<HTMLElement>('.sx-lesson-view')
    if (!view || tallest === null) return
    view.style.setProperty('--lesson-drawn', `${tallest}px`)
    return () => { view.style.removeProperty('--lesson-drawn') }
  }, [ref, tallest])
  const [w, h] = [(sheet?.w ?? 0) / small, (sheet?.h ?? 0) / small]
  const tight = phone && !!sheet && sheet.h < 270
  const gap = tight ? 9 : phone ? 14 : 22
  const longest = Math.max(0, ...[...partsOf(picture.draw)].flatMap(thing => (thing.type === 'bars' ? thing.bars.map(bar => bar.name.length) : thing.type === 'row' && thing.name ? [thing.name.replace(/\{[^}]*\}/g, '00').length] : [])))
  // On a phone long names stand over their bars instead.
  const nameWide = !longest || (phone && longest > 11) ? 0 : longest * (phone ? 10.5 : 12.5) + (phone ? 24 : 24)
  const bars = [...partsOf(picture.draw)].some(thing => thing.type === 'bars')
  const one = tapsOf(picture).filter(tap => tap.one).map(tap => tap.name)
  const onTap: PartProps['onTap'] = (name, piece, to) => {
    if (locked) return
    const on = Array.isArray(doing[name]) ? doing[name] : []
    const want = to ?? !on.includes(piece)
    if (want === on.includes(piece)) return
    cue?.()
    onDo({ ...doing, [name]: one.includes(name) ? (want ? [piece] : []) : want ? [...on, piece].sort((a, b) => a - b) : on.filter(other => other !== piece) })
  }
  const lights = useMemo(() => (lit ? lightsOn(picture, lit.on, lit.nth) : lit), [picture, lit?.on, lit?.nth, lit === undefined])
  // Where a number is tapped after something is pulled, the pull comes first: it is what shows the answer.
  const [pulled, setPulled] = useState(false)
  const begun = beginDoing(picture)
  if (!pulled && (!names.length || [...names, ...one].some(name => JSON.stringify(doing[name]) !== JSON.stringify(begun[name])))) setPulled(true)
  const named = pick ? picture.draw.filter(thing => (thing.type === 'box' || thing.type === 'shape') && !!thing.name && !('hold' in thing && thing.hold)) : []
  const answers = pick && named.length ? oneEach(pick.says.map(says => { const at = named.findIndex(thing => 'name' in thing && thing.name === says); return at < 0 ? null : at }), named.length) : null
  const part: PartProps = {
    picks: answers && new Map(named.map((thing, i) => [thing, { look: pick!.looks[answers[i]!], answer: answers[i]!, press: pick!.press && (() => pick!.press!(answers[i]!)) }])),
    lights, waits: !pulled,
    picture, drawn: { ...doing, ...drawn }, doing, look, said, onTap,
    handling: { values: numbers, locked, onDraw: hold, onRelease: release, onTake: () => cue?.(), onChange: next => onDo({ ...doing, ...next }) },
  }
  const worth = worthOf(picture, doing, { checked: look !== 'asking', solved: look === 'right' || look === 'shown', said })
  const whenOf = (section: Section) => ('block' in section ? 'when' in section.block ? section.block.when : undefined : 'beside' in section ? section.beside.when : undefined)
  const against = (a: string | undefined, b: string | undefined) => !!a && !!b && (squash(a) === `not${squash(b)}` || squash(b) === `not${squash(a)}`)
  // Two parts that take turns share one place, as tall as the taller, so nothing else moves when they change.
  const places = sections.reduce<Section[][]>((all, section) => {
    const last = all.at(-1)
    if (last?.length === 1 && against(whenOf(last[0]!), whenOf(section))) last.push(section); else all.push([section])
    return all
  }, [])
  // What stands under a single shop is as wide as the shop, and a shop is larger where there is room for it.
  const shop = picture.draw.some(thing => thing.type === 'card' && thing.looks === 'shop')
  const besides = picture.draw.flatMap(thing => (thing.type === 'beside' && thing.draw.some(one => one.type === 'card' && one.looks === 'shop') ? [thing.draw.length] : []))
  const big = phone ? 1 : clamp(Math.min((shop ? w / 420 : (w / Math.max(1, ...besides)) / 325), h / (110 + 105 * places.length)), 1, 1.5)
  const column = shop ? Math.min(w - (phone ? 24 : 0), shopWide(big)) : w
  const most = (place: Section[], of: (section: Section) => number) => Math.max(...place.map(of))
  // Bars have room for their names and a handle before the rest is shared out.
  const barsNeed = (place: Section[]) => Math.max(0, ...place.map(section => ('block' in section && section.block.type === 'bars' && places.length > 1 ? section.block.bars.length * (nameWide ? 34 : tight ? 44 : 56) : 0)))
  const free = h - gap * (places.length - 1) - places.reduce((sum, place) => sum + most(place, section => fixedOf(section, phone, tight) * big) + barsNeed(place), 0)
  const shares = places.reduce((sum, place) => sum + most(place, shareOf), 0) || 1
  const roomOf = (place: Section[]) => Math.max(32, barsNeed(place) + (Math.max(0, free) * most(place, shareOf)) / shares)
  const draw = (block: Block, key: number, wide: number, tall: number, source: Block = block): ReactNode => {
    const hidden = 'when' in block && !isTrue(block.when, worth)
    return <div key={`${key}${hidden}`} className="d-block" data-type={block.type} data-hidden={hidden || undefined} aria-hidden={hidden || undefined} {...quietly(lights, holdsLit(lights, source))}><BlockView {...part} lit={lights?.get(source)} thing={block} room={{ w: wide, h: tall, phone, names: nameWide, tight, column: column < w, big: phone ? undefined : big }} /></div>
  }
  return (
    <div ref={ref} className="sx-draw" data-look={look} data-bars={bars || undefined} data-tight={tight || undefined} >
      <span className="sx-page-said" role="img" aria-label={picture.says} />
      <div ref={all} className="d-all" style={{ gap, ...(small < 1 ? { width: w, height: h, transform: `scale(${small})` } : {}) }}>
      {sheet ? places.map((place, i) => {
        const tall = roomOf(place)
        const parts = place.map((section, n) => {
          const key = i * 2 + n
          if ('placed' in section) return <Scene key={key} {...part} things={section.placed} w={w} h={tall} />
          if ('block' in section) return draw(section.block, key, section.block.type === 'row' ? column : w, tall)
          const side = phone ? 12 : 28, hidden = !isTrue(section.beside.when, worth)
          const each = ((section.beside.draw.every(one => one.type === 'row') ? column : w) - side * (section.beside.draw.length - 1)) / section.beside.draw.length
          return <div key={`${key}${hidden}`} className="d-beside" data-hidden={hidden || undefined} aria-hidden={hidden || undefined} style={{ gap: side, ...(section.beside.draw.every(one => one.type === 'row') ? { width: column } : {}) }}>{section.beside.draw.map((block, at) => draw((block.type === 'row' && section.beside.when ? { ...block, when: section.beside.when } : block) as Block, at, each, tall, block as Block))}</div>
        })
        return parts.length > 1 ? <div key={i} className="d-turns">{parts}</div> : parts[0]
      }) : null}
      </div>
    </div>
  )
}

/** A drawing over another way to answer. What moves in it is there to be tried, and changes no answer. */
export function DrawingFigure({ picture, said, look, lit, pick }: { picture: Picture; said: Said; look: AnswerLook; lit?: DrawingViewProps['lit']; pick?: Picks }) {
  const [doing, setDoing] = useState(() => beginDoing(picture))
  return <DrawingView picture={picture} doing={doing} look={look} said={said} locked={false} onDo={setDoing} lit={lit} pick={pick} />
}
