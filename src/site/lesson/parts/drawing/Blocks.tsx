// The parts of a drawing that need no place: rows of things, cards, bars, a balance, a line of maths and a table. They
// stand one under the other and never touch, whatever numbers they are given.
import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { amountOf, bracesIn, fillWords, isTrue, partsOf, pickedParts, rangesOf, sayNumber, tapsOf, worthOf, type Block, type Lit, type Picture, type RowThing } from '@syntax-platform/course'
import { Rich } from '../core/Rich'
import { Beam } from './Beam'
import { Hold } from './Hold'
import { CALM, clamp, useDrawn, type Numbers } from './hand'
import { colorOf, movesWith, type PartProps } from './Scene'
import { dependsOn, reach, someDoings } from './laid'
import { inside as within, partQuiet, quietly } from './light'
import { SYMBOLS } from './symbols'

export interface Room { w: number; h: number; phone: boolean; /** Rows and bars with names stand in one column after them, this wide. */ names: number; tight?: boolean; /** It stands under a shop, and starts where the shop does. */ column?: boolean; /** How much larger than usual a shop is, where there is room. */ big?: number }
export const shopWide = (big = 1) => Math.round(420 * big)
type Props<T extends Block['type']> = PartProps & { thing: Extract<Block, { type: T }>; room: Room; /** What of it is spoken of. */ lit?: Lit }

const useWorth = ({ picture, drawn, doing, look, said }: PartProps) => {
  const now = { checked: look !== 'asking', solved: look === 'right' || look === 'shown', said }
  return { worth: worthOf(picture, drawn, now), real: worthOf(picture, doing, now) }
}
const changing = (picture: Picture) => [...rangesOf(picture).map(([name]) => name), ...tapsOf(picture).map(({ name }) => name), 'answer']
/** The most a number comes to, whatever the learner does, so that its room is there from the start. */
export function mostOf(picture: Picture, amounts: readonly (number | string)[]): number {
  return Math.max(...someDoings(picture).flatMap(doing => { const worth = worthOf(picture, doing, { checked: true, solved: true, said: 0 }); return amounts.map(one => amountOf(one, worth)) }).filter(Number.isFinite), 0)
}

/** Words on a piece are as large as it has room for. */
const fitted = (says: string | undefined, room = 50) => (says?.length === 1 ? { fontSize: 34 } : says && says.length > 2 ? { fontSize: Math.min(26, room / (says.length * 0.6)) } : undefined)

/** One piece in a row, 64 across. */
function Piece({ of, says, slab }: { of: RowThing['of']; says?: string; slab?: boolean }): ReactNode {
  if (of === 'part' || of === 'pane') return null
  if (slab) return <><rect className="d-side" x={-78} y={-27} width={156} height={58} rx={10} /><rect className="d-solid" x={-78} y={-31} width={156} height={56} rx={10} /><text className="d-on" y={-3}>{says}</text></>
  if (of === 'block') return <><rect className="d-side" x={-29} y={-26} width={58} height={58} rx={11} /><rect className="d-solid" x={-29} y={-29} width={58} height={55} rx={11} />{says ? <text className="d-on" y={-1} style={fitted(says)}>{says}</text> : null}</>
  if (of === 'dot') return <><circle className="d-solid" r={26} />{says ? <text className="d-on" style={fitted(says, 44)}>{says}</text> : null}</>
  if (of === 'ticket') return <><path className="d-side" d="M-30 -15Q-30 -19 -26 -19H26Q30 -19 30 -15V-6A7 7 0 0 0 30 8V19Q30 23 26 23H-26Q-30 23 -30 19V8A7 7 0 0 0 -30 -6Z" /><path className="d-solid" d="M-30 -19Q-30 -23 -26 -23H26Q30 -23 30 -19V-8A7 7 0 0 0 30 6V14Q30 18 26 18H-26Q-30 18 -30 14V6A7 7 0 0 0 -30 -8Z" /><path className="d-tear" d="M13 -16V12" />{says ? <text className="d-on" x={-8} y={-2} style={fitted(says, 36)}>{says}</text> : null}</>
  const stands = of === 'person' || of === 'cup'
  return <g transform={stands ? `translate(0 ${of === 'cup' ? 21 : 31})` : undefined}>{SYMBOLS[of](true, says)}</g>
}

/** Pieces to tap. A finger that slides over them goes on with what the first one began. */
function usePainting(name: string | undefined, on: readonly number[], locked: boolean, onTap: PartProps['onTap']) {
  const painting = useRef<boolean | null>(null)
  if (!name) return null
  return (piece: number, label: string, across: number, down = false) => ({
    role: 'checkbox', 'aria-checked': on.includes(piece), 'aria-label': label, 'data-leaves-enter': '', 'data-piece': piece, disabled: locked, tabIndex: piece === 0 ? 0 : -1,
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => { if (event.button) return; event.currentTarget.releasePointerCapture?.(event.pointerId); painting.current = !on.includes(piece); onTap(name, piece, painting.current) },
    onPointerMove: (event: PointerEvent) => {
      if (painting.current === null || !event.buttons) return
      const over = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-piece]')
      if (over && over.parentElement === (event.currentTarget as HTMLElement).parentElement) onTap(name, Number(over.dataset.piece), painting.current)
    },
    onPointerUp: () => { painting.current = null },
    onClick: (event: React.MouseEvent) => { if (!event.detail) onTap(name, piece) },
    onKeyDown: (event: KeyboardEvent) => {
      const [x, y] = down ? [across, 1] : [1, across]
      const by = ({ ArrowLeft: -x, ArrowRight: x, ArrowUp: -y, ArrowDown: y } as Record<string, number>)[event.key]
      if (!by) return
      event.preventDefault()
      event.currentTarget.parentElement!.querySelector<HTMLElement>(`[data-piece="${piece + by}"]`)?.focus()
    },
  } as const)
}

const TALL: Partial<Record<RowThing['of'], number>> = { ticket: 0.78, person: 1.12 }

/** How large a block on a balance is. It is one size on both sides, for one x is as much as another. */
export function loadOf(sides: readonly { most: number; across: number }[][], w: number, h: number, gap: number, mayTurn = true) {
  const fit = (turned: boolean) => Math.min(...sides.map(rows => {
    const sizes = rows.map(({ most, across }) => { const long = Math.min(across, most), lines = Math.ceil(most / across); return turned ? [lines, long] as const : [long, lines] as const })
    return Math.min(w / Math.max(...sizes.map(([wide]) => wide)), h / sizes.reduce((sum, [, tall]) => sum + tall, 0))
  })) - gap
  const [flat, up] = [fit(false), fit(true)]
  return mayTurn && up > flat * 1.15 ? { cell: up, turned: true } : { cell: flat, turned: false }
}

type RowProps = Props<'row'> & { taken?: { cell: number; turned: boolean } }
export const Row = (props: RowProps) => (props.thing.of === 'pane' || (props.thing.of === 'part' && props.thing.across && !props.thing.hold) ? <Undivided {...props} /> : props.thing.of === 'part' ? <Parted {...props} /> : <Pieces {...props} />)

/** What of a row is coloured: so many from the left, or from one to another. */
const isFilled = (filled: RowThing['filled'], worth: ReturnType<typeof worthOf>) => {
  if (filled === undefined) return () => 1
  const [from, to] = Array.isArray(filled) ? [amountOf(filled[0], worth) - 1, amountOf(filled[1], worth)] : [0, amountOf(filled, worth)]
  return (piece: number) => clamp(to - piece, 0, 1) - clamp(from - piece, 0, 1)
}
const wordOn = (says: RowThing['says'], piece: number, worth: ReturnType<typeof worthOf>) => { const one = Array.isArray(says) ? says[piece] : says; return one && fillWords(one, worth) }
/** What moves with the handle: the arrow, the end of what is coloured, or the end of the row. */
function leadOf(thing: RowThing, hold: string | null, picture: Picture) {
  const colored = Array.isArray(thing.filled) ? thing.filled[1] : thing.filled
  const by = (amount: RowThing['count'] | undefined) => amount !== undefined && !!hold && dependsOn(amount, hold, picture)
  return by(thing.across) ? { of: 'across' as const, amount: thing.across! } : by(thing.arrow) ? { of: 'arrow' as const, amount: thing.arrow! } : by(colored) ? { of: 'filled' as const, amount: colored! } : { of: 'count' as const, amount: thing.count }
}

/** One bar cut into equal parts. */
function Parted({ thing, room, lit, ...part }: RowProps) {
  const { picture, doing, look, handling, onTap } = part
  const { worth, real } = useWorth(part)
  const count = clamp(Math.round(amountOf(thing.count, worth)) || 1, 1, 60)
  const hold = thing.hold ? [thing.hold].flat()[0] as string : null
  const range = hold ? Object.fromEntries(rangesOf(picture))[hold] : undefined
  const named = thing.name ? room.names : 0
  // Every bar is as long as the others, whether it has a handle at its end or not.
  const spare = [...partsOf(picture.draw)].some(one => one.type === 'row' && one.of === 'part' && one.hold) ? 26 : 0
  const wide = Math.min(room.w - named - spare, 760), tall = clamp(room.h - (thing.arrow === undefined ? 10 : 50), 34, room.phone ? 60 : 76)
  const on = thing.tap && Array.isArray(doing[thing.tap]) ? doing[thing.tap] as number[] : []
  const tapped = usePainting(thing.tap, on, handling.locked, onTap)
  const filled = isFilled(thing.filled, worth)
  const lead = leadOf(thing, hold, picture)
  const at = amountOf(lead.amount, worth), one = wide / count
  const color = thing.color ? colorOf(thing, movesWith(thing, picture, changing(picture))) : 'c-one c-answer'
  return (
    <div className="d-row" data-look={look} data-named={thing.name ? '' : undefined}>
      {thing.name ? <span className="d-rowname" style={{ width: named || undefined, lineHeight: `${tall}px` }}>{fillWords(thing.name, real)}</span> : null}
      <div className={`d-pieces ${color || 'c-inky'}`} style={{ width: wide + spare, height: tall + (thing.arrow === undefined ? 0 : hold ? 66 : 26) }}>
        <div className="d-parted" style={{ width: wide, height: tall }}>
          {Array.from({ length: count }, (_, i) => {
            const full = thing.tap ? (on.includes(i) ? 1 : 0) : filled(i)
            const says = wordOn(thing.says, i, real)
            const inside = <><i style={{ transform: `scaleX(${full})` }} />{says ? <b data-on={full > 0.5 || undefined}>{says}</b> : null}</>
            return tapped ? <button key={i} type="button" {...tapped(i, `Part ${i + 1} of ${count}`, count)}>{inside}</button> : <span key={i} {...within(part.lights, lit, i)}>{inside}</span>
          })}
        </div>
        {thing.arrow === undefined ? null : <Arrow x={(amountOf(thing.arrow, worth) - 0.5) * one} y={tall} held={lead.of === 'arrow'} />}
        {hold && range ? <Hold {...handling} way="x" settled={look !== 'asking'} at={lead.of === 'arrow' ? { x: (at - 0.5) * one, y: tall + 42 } : { x: at * one, y: tall / 2 }} stops={{ [hold]: { min: range.from, max: range.to, step: range.step } }} label={range.name ?? thing.name ?? 'Parts'} says={`${sayNumber(handling.values[hold]!)}${range.unit ? ` ${range.unit}` : ''}`}
          read={p => reach({ x: p.x / one + (lead.of === 'arrow' ? 0.5 : 0), y: 0 }, [hold], picture, handling.values, numbers => ({ x: amountOf(lead.amount, worthOf(picture, { ...doing, ...numbers }, { checked: false })), y: 0 }))} /> : null}
      </div>
    </div>
  )
}

/** How many stand in a line now. */
const acrossOf = (thing: RowThing, worth: ReturnType<typeof worthOf>) => (thing.across === undefined ? undefined : Math.max(1, Math.round(amountOf(thing.across, worth)) || 1))

/** One sheet cut into squares: a bar of chocolate, a garden, or the panes of a window. */
function Undivided({ thing, room, lit, ...part }: RowProps) {
  const { picture, doing, look, handling, onTap } = part
  const { worth, real } = useWorth(part)
  const count = clamp(Math.round(amountOf(thing.count, worth)) || 1, 1, 100)
  const glass = thing.of === 'pane'
  const across = Math.min(acrossOf(thing, worth) ?? (count > 5 ? Math.ceil(count / 2) : count), count), lines = Math.ceil(count / across)
  const edge = glass ? 44 : 0, sill = glass ? 18 : 0
  const cell = Math.max(24, Math.min((room.w - edge * 2 - 12) / across, (room.h - (glass ? 32 : 0) - sill - 12) / lines, room.phone ? 96 : 124))
  const on = thing.tap && Array.isArray(doing[thing.tap]) ? doing[thing.tap] as number[] : []
  const tapped = usePainting(thing.tap, on, handling.locked, onTap)
  const filled = thing.tap || thing.filled !== undefined ? isFilled(thing.filled, worth) : () => (glass ? 0 : 1)
  const color = thing.color ? colorOf(thing, movesWith(thing, picture, changing(picture))) : 'c-one c-answer'
  return (
    <div className={`d-sheet ${color || 'c-inky'}`} data-look={look} data-glass={glass || undefined}>
      <div className="d-parted" style={{ display: 'grid', gridTemplateColumns: `repeat(${across}, ${cell}px)`, gridAutoRows: cell }}>
        {Array.from({ length: count }, (_, i) => {
          const full = thing.tap ? (on.includes(i) ? 1 : 0) : filled(i), says = wordOn(thing.says, i, real)
          const inside = <><i style={{ transform: `scaleX(${full})` }} />{glass ? <svg className="d-glint" viewBox="0 0 100 100" aria-hidden="true"><path d="M22 46L46 22M22 68L34 56" /></svg> : null}{says ? <b data-on={full > 0.5 || undefined}>{says}</b> : null}</>
          return tapped ? <button key={i} type="button" {...tapped(i, `${glass ? 'Pane' : 'Part'} ${i + 1} of ${count}`, across)}>{inside}</button> : <span key={i} {...within(part.lights, lit, i)}>{inside}</span>
        })}
      </div>
    </div>
  )
}
const Arrow = ({ x, y, held }: { x: number; y: number; held: boolean }) => <svg className={`d-pointer${held ? ' c-one c-answer' : ''}`} width={24} height={20} viewBox="0 0 24 20" aria-hidden="true" style={{ transform: `translate(${x - 12}px, ${y + 4}px)` }}><path className="d-full" d="M12 2L22 18H2Z" /></svg>

function Pieces({ thing, room, taken, lit, ...part }: RowProps) {
  const { picture, doing, look, handling, onTap } = part
  const { worth, real } = useWorth(part)
  const veil = (piece: number) => within(part.lights, lit, piece)
  const count = clamp(amountOf(thing.count, worth) || 0, 0, 200)
  const usual = useMemo(() => Math.max(1, Math.min(200, Math.ceil(mostOf(picture, [thing.count]) - 1e-9))), [picture, thing])
  const more = typeof thing.more === 'string' ? isTrue(thing.more, real) : !!thing.more
  const most = Math.max(usual, Math.ceil(count)) + (thing.more === true ? 2 : 0)
  const gap = room.phone ? 5 : 8
  const tall = TALL[thing.of] ?? 1
  // On a balance one block with a number of its own is larger than the rest.
  const slab = !!taken && thing.of === 'block' && most === 1 && typeof thing.says === 'string' && thing.says.length > 1
  const fresh = /\bchecked\b/.test((thing.when ?? '').replace(/not checked/g, ''))
  const hold = thing.hold ? [thing.hold].flat()[0] as string : null
  const lead = leadOf(thing, hold, picture)
  const points = thing.arrow !== undefined
  const under = !points ? 0 : lead.of === 'arrow' ? 68 : 28
  // Lines that grow longer and shorter: each piece walks to its new place, in the room that the longest line asks for.
  const flows = typeof thing.across === 'string'
  const grip = !hold || lead.of === 'arrow' ? 0 : lead.of === 'filled' ? 24 : taken ? 40 : 72
  const named = thing.name ? room.names : 0
  const least = points ? 24 : room.phone ? (thing.hold && most <= 12 ? 44 : 30) : 40
  const wide = room.w - grip - named
  // What does not fit on one line is cut into lines as long as each other.
  const fits = Math.max(1, Math.floor(wide / least))
  // Lines of ten, unless they would be so low that a longer line is better.
  const tens = Math.min(10, most), low = !taken && (room.h - under) / Math.ceil(most / tens) < 44 && fits > tens
  const longest = useMemo(() => Math.min(20, mostOf(picture, [thing.across ?? 1])), [picture, thing])
  const want = Math.min(acrossOf(thing, real) ?? (points || low ? most : tens), most)
  const across = flows || want <= fits ? want : Math.ceil(want / Math.ceil(want / fits))
  const lines = Math.ceil(most / across)
  const lengths = useMemo(() => (flows ? someDoings(picture).map(doing => acrossOf(thing, worthOf(picture, doing, { checked: false }))!) : []), [flows, picture, thing])
  const near = room.phone ? 20 : 17
  // Money is one size whether there is little of it or much.
  const tappedToo = [...partsOf(picture.draw)].some(one => one.type === 'row' && one.of === thing.of && one.tap)
  const largest = thing.of === 'coin' ? (room.tight ? 34 : room.phone ? 44 : 54) + (tappedToo ? 8 : 0) : room.phone ? 70 : 88
  const cell = Math.max(16, Math.min(largest, taken ? Math.min(taken.cell, room.phone ? 56 : 78) : flows ? Math.min(...lengths.map(one => Math.min(wide / one - gap, ((room.h - under) / Math.ceil(most / one) - gap) / tall))) : Math.min(wide / across - gap, ((room.h - under) / lines - gap) / tall)))
  // A pile grows up from where it stands.
  const pile = !taken && across === 1 && lines > 1 && !flows && !points && !thing.tap && !Array.isArray(thing.says)
  // Stood on end, a row of five is a pile of five.
  const spot = (i: number) => (taken?.turned ? [Math.floor(i / across), i % across] : pile ? [0, lines - 1 - i] : [i % across, Math.floor(i / across)]) as [number, number]
  // On a balance what there is stands on the pan, with no room kept over it.
  // Rows with names are held against each other, so a short one starts where a long one does.
  const [columns, rows] = taken?.turned ? [lines, across] : [thing.name && !taken && typeof thing.across === 'number' ? clamp(thing.across, across, fits) : across, taken && !thing.tap ? Math.max(1, Math.ceil((count - 1e-6) / across)) : lines]
  const [stepX, stepY] = [cell + gap, cell * tall + gap]
  const on = thing.tap && Array.isArray(doing[thing.tap]) ? doing[thing.tap] as number[] : []
  const tapped = usePainting(thing.tap, on, handling.locked, onTap)
  const filled = isFilled(thing.filled, worth)
  const moved = movesWith(thing, picture, changing(picture))
  const color = thing.color ? colorOf(thing, moved) : moved ? 'c-one c-answer' : 'c-one'
  // What goes on fades out on the line it stands in.
  const shown = Math.min(more ? across * Math.ceil((count + 1) / across) : 200, Math.ceil(count - 0.02) + (more ? 2 : 0))
  const at = amountOf(lead.amount, worth)
  const endRow = lead.of === 'across' ? 0 : Math.floor(Math.max(0, at - 1e-6) / across), end = { x: at - endRow * across, y: pile ? lines - Math.max(at, 0.5) : endRow }
  const range = hold ? Object.fromEntries(rangesOf(picture))[hold] : undefined
  const countAt = (numbers: Numbers) => amountOf(lead.amount, worthOf(picture, { ...doing, ...numbers }, { checked: false }))
  return (
    <div className="d-row" data-look={look} data-named={thing.name ? '' : undefined} style={room.column && hold ? { width: room.w, justifyContent: 'flex-start' } : undefined}>
      {thing.name && !taken ? <span className="d-rowname" style={{ width: named || undefined, lineHeight: `${cell * tall}px`, ...(pile ? { alignSelf: 'flex-end' } : {}) }}>{fillWords(thing.name, real)}</span> : null}
      <div className={`d-pieces ${color}`} data-flows={flows || undefined} style={{ width: (flows ? Math.min(most, longest) : columns) * stepX - gap + grip, height: (flows ? Math.max(...lengths.map(one => Math.ceil(most / one))) : rows) * stepY - gap + under }}>
        {Array.from({ length: Math.max(shown, thing.tap ? most : 0) }, (_, i) => {
          const beyond = more && i >= count
          const part = beyond ? 1 : clamp(count - i, 0, 1)
          const whole = thing.tap ? (taken ? !on.includes(i) : on.includes(i)) : filled(i) > 0.5
          const place = { width: cell, height: cell * tall, ...(slab ? { left: '50%', marginLeft: -cell / 2, overflow: 'visible' } : {}), ...(beyond ? { opacity: i - count < 1 ? 0.4 : 0.14 } : {}), transform: `translate(${spot(i)[0] * stepX}px, ${spot(i)[1] * stepY}px)` }
          const says = wordOn(thing.says, i, real)
          const inside = (
            <svg viewBox={`-32 ${-32 * tall} 64 ${64 * tall}`} className={fresh ? 'd-drop' : undefined} data-empty={whole ? undefined : ''} style={fresh ? { animationDelay: `${Math.min(i, 12) * 60}ms` } : part < 1 ? { clipPath: pile ? `inset(${(1 - part) * 100}% -4px -4px)` : `inset(-4px ${(1 - part) * 100}% -4px 0)` } : undefined}>
              <g className="d-place" data-read={Array.isArray(thing.says) || undefined}><Piece of={thing.of} says={Array.isArray(thing.says) ? says : undefined} /></g><g className="d-piece"><Piece of={thing.of} says={says} slab={slab} /></g>
            </svg>
          )
          return tapped ? <button key={i} type="button" className="d-cell" style={place} {...tapped(i, Array.isArray(thing.says) ? says ?? `${i + 1}` : `${says ?? thing.of} ${i + 1} of ${most}`, across, taken?.turned)}>{inside}</button> : <span key={i} className="d-cell" style={place}><span {...veil(i)}>{inside}</span></span>
        })}
        {points ? <Arrow x={(amountOf(thing.arrow!, worth) - 0.5) * stepX - gap / 2} y={cell * tall} held={lead.of === 'arrow'} /> : null}
        {hold && range && !more ? <Hold {...handling} way={pile ? 'y' : 'x'} settled={look !== 'asking'} at={lead.of === 'arrow' ? { x: (at - 0.5) * stepX - gap / 2, y: cell * tall + 44 } : { x: end.x * stepX + near, y: end.y * stepY + (cell * tall) / 2 }} stops={{ [hold]: { min: range.from, max: range.to, step: range.step } }} label={range.name ?? thing.name ?? `How many ${thing.of}s`}
          says={`${sayNumber(handling.values[hold]!)}${range.unit ? ` ${range.unit}` : ''}`}
          read={p => { if (lead.of === 'arrow') return reach({ x: (p.x + gap / 2) / stepX + 0.5, y: 0 }, [hold], picture, handling.values, numbers => ({ x: countAt(numbers), y: 0 })); if (lead.of === 'across') return reach({ x: (p.x - near) / stepX, y: 0 }, [hold], picture, handling.values, numbers => ({ x: countAt(numbers), y: 0 })); if (pile) return reach({ x: lines - (p.y - (cell * tall) / 2) / stepY, y: 0 }, [hold], picture, handling.values, numbers => ({ x: countAt(numbers), y: 0 })); const line = lines > 1 ? clamp(Math.floor(p.y / stepY), 0, lines - 1) : 0; return reach({ x: line * across + clamp((p.x - near) / stepX, 0, across), y: 0 }, [hold], picture, handling.values, numbers => ({ x: countAt(numbers), y: 0 })) }} /> : null}
      </div>
    </div>
  )
}

export function Bars({ thing, room, lit: _, ...part }: Props<'bars'>) {
  const { picture, doing, handling } = part
  const { worth, real } = useWorth(part)
  const usual = useMemo(() => mostOf(picture, thing.bars.map(bar => bar.value)) || 1, [picture, thing])
  // An answer from under the picture may be more than anything in it.
  const most = Math.max(usual, ...thing.bars.map(bar => amountOf(bar.value, real) || 0))
  const over = room.names === 0
  const beside = room.names
  const end = (`${sayNumber(Math.round(most))}${thing.unit ?? ''}`.length + 1) * (room.phone ? 13 : 16) + (thing.bars.some(bar => bar.hold) ? 64 : 0)
  const wide = room.w - beside - end
  const many = thing.bars.length > 2, pulled = thing.bars.some(bar => bar.hold)
  // Under its name a handle has to keep clear of it.
  const name = over ? (pulled ? 38 : 34) : 12
  const tall = Math.max(24, Math.min(room.phone ? 40 : 60, room.h / thing.bars.length - name))
  const lineOf = tall + name
  return (
    <div className="d-bars" style={{ height: thing.bars.length * lineOf }}>
      {thing.bars.map((bar, i) => {
        const value = amountOf(bar.value, worth), number = amountOf(bar.value, real)
        // The bar that is pulled is blue, and the others stand back.
        const color = bar.color ? colorOf(bar, false) : bar.hold ? 'c-one c-answer' : pulled ? 'c-pale' : many || i === 0 ? 'c-one' : 'c-two'
        const long = Math.max(0, (value / most) * wide)
        const hold = bar.hold ? [bar.hold].flat()[0] as string : null
        const range = hold ? Object.fromEntries(rangesOf(picture))[hold] : undefined
        const y = i * lineOf + (over ? name - 4 : 6)
        return (
          <div key={i} className={color} {...partQuiet(part.lights, bar)}>
            <span className="d-rowname" style={over ? { top: y - (pulled ? 32 : 28), left: 0 } : { top: y, left: 0, width: beside - 16, lineHeight: `${tall}px` }}>{bar.name}</span>
            <span className="d-bar" style={{ top: y, left: beside, height: tall, width: wide, clipPath: `inset(0 ${Math.max(0, wide - long)}px 0 0 round 10px)` }}><i style={{ transform: `translateX(${long - wide}px)` }} /></span>
            <b className="d-barend" style={{ transform: `translate(${beside + long + (hold ? 58 : 12)}px, ${y}px)`, lineHeight: `${tall}px` }}>{sayNumber(Math.round(number * 100) / 100)}{thing.unit ? ` ${thing.unit}` : ''}</b>
            {hold && range ? <Hold {...handling} way="x" settled={part.look !== 'asking'} at={{ x: beside + long + 24, y: y + tall / 2 }} stops={{ [hold]: { min: range.from, max: range.to, step: range.step } }} label={range.name ?? bar.name} says={`${sayNumber(handling.values[hold]!)}${range.unit ? ` ${range.unit}` : ''}`}
              read={p => reach({ x: p.x - 24 - beside, y: 0 }, [hold], picture, handling.values, numbers => ({ x: (amountOf(bar.value, worthOf(picture, { ...doing, ...numbers }, { checked: false })) / most) * wide, y: 0 }))} /> : null}
          </div>
        )
      })}
    </div>
  )
}

export function Balance({ thing, room, lit: _, ...part }: Props<'balance'>) {
  const { picture, doing } = part
  const { real } = useWorth(part)
  const weigh = (rows: RowThing[]) => rows.reduce((sum, row) => {
    const off = row.tap && Array.isArray(doing[row.tap]) ? (doing[row.tap] as number[]).length : 0
    return sum + (amountOf(row.count, real) - off) * (row.worth === undefined ? 1 : amountOf(row.worth, real))
  }, 0)
  const [left, right] = [weigh(thing.left), weigh(thing.right)]
  const off = right - left
  const lean = !(Math.abs(off) >= 1e-6) ? 0 : Math.sign(off) * Math.min(9, 3 + (14 * Math.abs(off)) / Math.max(1, left, right))
  const { drawn: { lean: tilt = 0 } } = useDrawn({ lean }, CALM)
  const w = Math.min(room.w, 760), arm = w * 0.255
  const pan = w * 0.46
  const h = Math.max(room.tight ? 120 : 140, Math.min(room.h, room.phone ? 460 : 430))
  const foot = room.tight && !thing.names ? 22 : Math.min(room.phone ? 64 : 92, h * 0.24)
  const top = h - foot - 14
  const drop = Math.sin(tilt * Math.PI / 180) * arm
  // One that never moves needs no room to tip.
  const sway = [...thing.left, ...thing.right].some(row => row.tap || movesWith(row, picture, changing(picture))) ? arm * Math.sin(9 * Math.PI / 180) : 0
  const gap = room.phone ? 5 : 8
  const mosts = useMemo(() => [thing.left, thing.right].map(rows => rows.map(row => Math.max(1, Math.ceil(mostOf(picture, [row.count]) - 1e-9)))), [picture, thing])
  // A row that is pulled longer grows across, and needs room for its handle.
  const pulled = [...thing.left, ...thing.right].some(row => row.hold)
  // Lines of 5 are the easiest to count. Shorter ones are taken only where that makes the blocks clearly larger.
  const [usual, taken] = [5, 4, 3].map(across => [across, loadOf([thing.left, thing.right].map((rows, side) => rows.map((row, i) => ({ most: mosts[side]![i]!, across: acrossOf(row, real) ?? across }))), pan - 12 - (pulled ? 40 : 0), top - sway - 26, gap, !pulled)] as const)
    .reduce((best, one) => (best[1].cell < 34 && one[1].cell > best[1].cell * 1.2 ? one : best))
  const load = (rows: RowThing[], side: -1 | 1) => (
    <div className="d-load" style={{ width: pan, left: w / 2 + side * arm - pan / 2, bottom: h - top + 16, transform: `translateY(${side * drop}px)` }}>
      {rows.map((row, i) => <div key={i} {...partQuiet(part.lights, row)}><Row {...part} lit={part.lights?.get(row)} taken={taken} thing={{ ...row, across: acrossOf(row, real) ?? usual }} room={{ w: 4000, h: 4000, phone: room.phone, names: 0 }} /></div>)}
    </div>
  )
  return (
    <div className="d-balance" style={{ width: w, height: h }} data-lean={Math.sign(off)}>
      <svg {...quietly(part.lights, false)} width={w} height={h} aria-hidden="true">
        <path className="d-frame d-paper" d={`M${w / 2} ${top + 6}L${w / 2 - foot * 0.42} ${h - 4}H${w / 2 + foot * 0.42}Z`} />
        <path className="d-frame" d={`M${w / 2 - foot * 0.8} ${h - 4}H${w / 2 + foot * 0.8}`} />
        <path className="d-line" d={`M${w / 2 - arm} ${top - drop}L${w / 2 + arm} ${top + drop}`} />
        {([-1, 1] as const).map(side => <path key={side} className="d-line" d={`M${w / 2 + side * arm} ${top + side * drop}v-12M${w / 2 + side * arm - pan / 2} ${top + side * drop - 13}h${pan}`} />)}
        <circle className="d-frame d-paper" cx={w / 2} cy={top} r={8} />
      </svg>
      {load(thing.left, -1)}{load(thing.right, 1)}
      {thing.names ? thing.names.map((name, i) => <span key={i} className="d-rowname" style={{ left: w / 2 + (i ? arm : -arm), top: h - foot + 20, transform: 'translateX(-50%)' }}>{name}</span>) : null}
    </div>
  )
}

/** A number in words has the colour of what the learner changes it with. One that hangs on two colours has none. */
function liveColor(rule: string, picture: Picture): string | undefined {
  const colors = new Set([...partsOf(picture.draw)].flatMap(thing => {
    const by = [('hold' in thing && thing.hold) || [], ('tap' in thing && thing.tap) || []].flat() as string[]
    return by.some(name => dependsOn(rule, name, picture)) ? [colorOf({ ...thing, color: 'color' in thing && thing.color !== 'ink' ? thing.color : undefined } as { color?: 'blue' }, true)] : []
  }))
  if (!colors.size) return dependsOn(rule, 'answer', picture) || rangesOf(picture).some(([name]) => dependsOn(rule, name, picture)) ? 'c-one c-answer d-live' : undefined
  return colors.size === 1 ? `${[...colors][0]} d-live` : 'd-live'
}

/** Words with live numbers in them: what the learner changes is in its colour. */
function Live({ text, plain, ...part }: PartProps & { text: string; plain?: boolean }) {
  const { real } = useWorth(part)
  return text.split(/(\{[^{}]*\})/).filter(Boolean).map((piece, i) => {
    const [rule] = bracesIn(piece)
    if (rule === undefined) return /[$*`]/.test(piece) ? <Rich key={i} text={piece} /> : <span key={i}>{piece}</span>
    return <span key={i} className={plain ? undefined : liveColor(rule, part.picture)}>{fillWords(piece, real)}</span>
  })
}

/** The letters that are spoken of in the colour of what matters, the others quieter. */
function Spelled({ text, letters, spoken, ...part }: PartProps & { text: string; letters: readonly [number, number][]; spoken: boolean }) {
  const ends = [0, ...letters.flat(), text.length]
  return ends.slice(1).map((to, i) => { const from = ends[i]!, piece = text.slice(from, to); return piece ? <span key={from} data-part="" data-quiet={spoken && !(i % 2) ? '' : undefined} className={spoken && i % 2 ? 'c-one d-spoken' : undefined}><Live {...part} text={piece} /></span> : null })
}

export function Sum({ thing, room: _, lit, ...part }: Props<'sum'>) {
  const { doing, handling, onTap } = part
  // It stays cut where it was cut, so the rest can come back as softly as it went.
  const letters = lit && lit !== true && 'letters' in lit ? lit.letters : null
  const [cut, setCut] = useState(letters)
  if (letters && letters !== cut) setCut(letters)
  if (!thing.tap) return <p className="d-sum">{cut ? <Spelled {...part} text={thing.says} letters={letters ?? cut} spoken={!!letters} /> : <Live {...part} text={thing.says} />}</p>
  const on = Array.isArray(doing[thing.tap]) ? doing[thing.tap] as number[] : []
  return (
    <p className="d-sum" role="radiogroup" data-waits={part.waits || undefined}>
      {pickedParts(thing.says).map(({ text, piece }, i) => (piece === null ? <span key={i}><Live {...part} text={text} /></span> : (
        <button key={i} type="button" className="d-pick c-one c-answer" role="radio" aria-checked={on.includes(piece)} disabled={handling.locked || part.waits} data-piece={piece} tabIndex={(on[0] ?? 0) === piece ? 0 : -1}
          onClick={() => onTap(thing.tap!, piece, true)}
          onKeyDown={event => { const by = ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 } as Record<string, number>)[event.key]; if (!by) return; event.preventDefault(); const next = event.currentTarget.parentElement!.querySelector<HTMLElement>(`[data-piece="${piece + by}"]`); next?.focus(); if (next) onTap(thing.tap!, piece + by, true) }}
        ><Live {...part} text={text} plain /></button>
      )))}
    </p>
  )
}

export function Card({ thing, room, lit, ...part }: Props<'card'>) {
  if (thing.looks === 'shop') return (
    <div className={`d-card d-shop ${thing.color ? colorOf(thing, false) : ''}`} data-looks="shop" style={{ ...(room.column ? { width: Math.min(room.w - (room.phone ? 24 : 0), shopWide(room.big)) } : {}), ...(room.big ? { fontSize: `calc(var(--draw-number) * ${room.big})`, width: `min(100%, ${shopWide(room.big)}px)` } : {}) }}>
      {thing.title ? <p className="d-sign" {...within(part.lights, lit, -1)}><Live {...part} text={thing.title} /></p> : null}
      <div className="d-front">
        <div className="d-prices">{thing.lines.map((line, i) => { const cut = line.search(/:\s/); return cut < 0 ? <p key={i} {...within(part.lights, lit, i)}><Live {...part} text={line} /></p> : <p key={i} {...within(part.lights, lit, i)}><span><Live {...part} text={line.slice(0, cut)} /></span><b><Live {...part} text={line.slice(cut + 1).trim()} /></b></p> })}</div>
        <svg {...within(part.lights, lit)} className="d-door" viewBox="0 0 64 104" aria-hidden="true"><path className="d-frame d-body" d="M4 102V8Q4 2 10 2H54Q60 2 60 8V102" /><path className="d-frame d-paper" d="M16 16H48V52H16Z" /><circle className="d-full" cx={48} cy={66} r={4} /></svg>
      </div>
    </div>
  )
  return (
    <div className="d-card" data-looks={thing.looks}>
      {thing.title ? <p className="d-title" {...within(part.lights, lit, -1)}><Live {...part} text={thing.title} /></p> : null}
      {thing.lines.map((line, i) => {
        const cut = thing.looks === 'speech' || thing.looks === 'code' ? -1 : line.search(/:\s/)
        return cut < 0 ? <p key={i} {...within(part.lights, lit, i)}><Live {...part} text={line} /></p> : <p key={i} className="d-split" {...within(part.lights, lit, i)}><span><Live {...part} text={line.slice(0, cut)} /></span><b><Live {...part} text={line.slice(cut + 1).trim()} /></b></p>
      })}
    </div>
  )
}

const Mark = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path className="d-line" d={d} /></svg>
export function Table({ thing, room, lit, ...part }: Props<'table'>) {
  const { doing, handling, onTap } = part
  const on = thing.tap && Array.isArray(doing[thing.tap]) ? doing[thing.tap] as number[] : []
  const tapped = usePainting(thing.tap, on, handling.locked, onTap)
  const down = thing.down.length > 0
  const tall = Math.max(38, Math.min(room.phone ? 54 : 66, room.h / (thing.cells.length + 1) - 6))
  let empty = -1
  return (
    <div className="d-table" role="table" style={{ gridTemplateColumns: `${down ? 'auto ' : ''}repeat(${thing.across.length}, minmax(0, 1fr))`, gridAutoRows: tall, '--wide': `${thing.across.length * (tall * 1.75) + (down ? 120 : 0)}px` } as CSSProperties}>
      {down ? <span /> : null}
      {thing.across.map((name, i) => <span key={i} className="d-head" {...within(part.lights, lit, i)}>{name}</span>)}
      {thing.cells.map((cells, y) => [
        down ? <span key={`d${y}`} className="d-head" data-side="" {...within(part.lights, lit, 100 + y)}>{thing.down[y] ?? ''}</span> : null,
        ...thing.across.map((name, x) => {
          const cell = (cells[x] ?? '').trim()
          const key = `${x} ${y}`
          const quiet = within(part.lights, lit, x, 100 + y, 1000 + y * thing.across.length + x)
          if (/^[x✗×]$/i.test(cell)) return <span key={key} {...quiet} className="d-tablecell" role="img" aria-label="crossed out"><Mark d="M6 6L18 18M18 6L6 18" /></span>
          if (/^(ok|✓|yes)$/i.test(cell)) return <span key={key} {...quiet} className="d-tablecell c-one" role="img" aria-label="ticked"><Mark d="M5 13L10 18L19 7" /></span>
          if (cell || !tapped) return <span key={key} {...quiet} className="d-tablecell"><Live {...part} text={cell} /></span>
          empty += 1
          return <button key={key} type="button" className="d-tablecell c-one c-answer" {...tapped(empty, `${thing.down[y] ? `${thing.down[y]}, ` : ''}${name}`, thing.across.length)}><i /></button>
        }),
      ])}
    </div>
  )
}

export function BlockView(props: PartProps & { thing: Block; room: Room; lit?: Lit }) {
  switch (props.thing.type) {
    case 'row': return <Row {...props} thing={props.thing} />
    case 'bars': return <Bars {...props} thing={props.thing} />
    case 'balance': return <Balance {...props} thing={props.thing} />
    case 'beam': return <Beam {...props} thing={props.thing} />
    case 'sum': return <Sum {...props} thing={props.thing} />
    case 'card': return <Card {...props} thing={props.thing} />
    case 'table': return <Table {...props} thing={props.thing} />
  }
}
