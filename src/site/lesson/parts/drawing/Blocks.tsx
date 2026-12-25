// The parts of a drawing that need no place: rows of things, cards, bars, a balance, a line of maths and a table. They
// stand one under the other and never touch, whatever numbers they are given.
import { useMemo, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { amountOf, bracesIn, fillWords, isTrue, partsOf, pickedParts, rangesOf, sayNumber, tapsOf, worthOf, type Block, type Picture, type RowThing } from '@syntax-platform/course'
import { Rich } from '../core/Rich'
import { Hold } from './Hold'
import { clamp, useDrawn, type Numbers } from './hand'
import { colorOf, movesWith, type PartProps } from './Scene'
import { dependsOn, reach, someDoings } from './laid'
import { SYMBOLS } from './symbols'

export interface Room { w: number; h: number; phone: boolean; /** Rows and bars with names stand in one column after them, this wide. */ names: number }
type Props<T extends Block['type']> = PartProps & { thing: Extract<Block, { type: T }>; room: Room }

const useWorth = ({ picture, drawn, doing, look, said }: PartProps) => {
  const now = { checked: look !== 'asking', solved: look === 'right' || look === 'shown', said }
  return { worth: worthOf(picture, drawn, now), real: worthOf(picture, doing, now) }
}
const changing = (picture: Picture) => [...rangesOf(picture).map(([name]) => name), ...tapsOf(picture).map(({ name }) => name), 'answer']
/** The most a number comes to, whatever the learner does, so that its room is there from the start. */
export function mostOf(picture: Picture, amounts: readonly (number | string)[]): number {
  return Math.max(...someDoings(picture).flatMap(doing => { const worth = worthOf(picture, doing, { checked: true, solved: true, said: 0 }); return amounts.map(one => amountOf(one, worth)) }).filter(Number.isFinite), 0)
}

/** One piece in a row, 64 across. */
function Piece({ of, says, slab }: { of: RowThing['of']; says?: string; slab?: boolean }): ReactNode {
  if (slab) return <><rect className="d-side" x={-78} y={-27} width={156} height={58} rx={10} /><rect className="d-solid" x={-78} y={-31} width={156} height={56} rx={10} /><text className="d-on" y={-3}>{says}</text></>
  if (of === 'block') return <><rect className="d-side" x={-29} y={-26} width={58} height={58} rx={11} /><rect className="d-solid" x={-29} y={-29} width={58} height={55} rx={11} />{says ? <text className="d-on" y={-1}>{says}</text> : null}</>
  if (of === 'dot') return <circle className="d-solid" r={24} />
  if (of === 'ticket') return <><path className="d-side" d="M-30 -15Q-30 -19 -26 -19H26Q30 -19 30 -15V-6A7 7 0 0 0 30 8V19Q30 23 26 23H-26Q-30 23 -30 19V8A7 7 0 0 0 -30 -6Z" /><path className="d-solid" d="M-30 -19Q-30 -23 -26 -23H26Q30 -23 30 -19V-8A7 7 0 0 0 30 6V14Q30 18 26 18H-26Q-30 18 -30 14V6A7 7 0 0 0 -30 -8Z" /><path className="d-tear" d="M13 -16V12" />{says ? <text className="d-on" x={-8} y={-2}>{says}</text> : null}</>
  const stands = of === 'person' || of === 'cup'
  return <g transform={stands ? `translate(0 ${of === 'cup' ? 21 : 31})` : undefined}>{SYMBOLS[of](true, says)}</g>
}

/** Pieces to tap. A finger that slides over them goes on with what the first one began. */
function usePainting(name: string | undefined, on: readonly number[], locked: boolean, onTap: PartProps['onTap']) {
  const painting = useRef<boolean | null>(null)
  if (!name) return null
  return (piece: number, label: string, across: number) => ({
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
      const by = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across, ArrowDown: across } as Record<string, number>)[event.key]
      if (!by) return
      event.preventDefault()
      event.currentTarget.parentElement!.querySelector<HTMLElement>(`[data-piece="${piece + by}"]`)?.focus()
    },
  } as const)
}

const TALL: Partial<Record<RowThing['of'], number>> = { ticket: 0.78, person: 1.12 }

export function Row({ thing, room, taken, ...part }: Props<'row'> & { taken?: boolean }) {
  const { picture, doing, look, handling, onTap } = part
  const { worth, real } = useWorth(part)
  const count = clamp(amountOf(thing.count, worth) || 0, 0, 200)
  const usual = useMemo(() => Math.max(1, Math.min(200, Math.ceil(mostOf(picture, [thing.count]) - 1e-9))), [picture, thing])
  const more = typeof thing.more === 'string' ? isTrue(thing.more, real) : !!thing.more
  const most = Math.max(usual, Math.ceil(count)) + (thing.more ? 2 : 0)
  const gap = room.phone ? 5 : 8
  const tall = TALL[thing.of] ?? 1
  // On a balance one block with a number of its own is larger than the rest.
  const slab = taken && thing.of === 'block' && most === 1 && (thing.says?.length ?? 0) > 1
  const fresh = /\bchecked\b/.test(thing.when ?? '')
  const grip = thing.hold ? 72 : 0
  const named = thing.name ? room.names : 0
  const least = room.phone ? 30 : 40
  const wide = room.w - grip - named
  const across = Math.max(1, Math.min(thing.across ?? Math.min(10, most), most, thing.across ? 99 : Math.floor(wide / least)))
  const lines = Math.ceil(most / across)
  const near = room.phone ? 20 : 17
  const cell = Math.max(16, Math.min(room.phone ? 56 : 78, wide / across - gap, (room.h / lines - gap) / tall))
  const [stepX, stepY] = [cell + gap, cell * tall + gap]
  const box = useRef<HTMLDivElement>(null)
  const on = thing.tap && Array.isArray(doing[thing.tap]) ? doing[thing.tap] as number[] : []
  const tapped = usePainting(thing.tap, on, handling.locked, onTap)
  const filled = thing.filled === undefined ? Infinity : amountOf(thing.filled, worth)
  const moved = movesWith(thing, picture, changing(picture))
  const color = thing.color ? colorOf(thing, moved) : moved ? 'c-one c-answer' : 'c-one'
  const shown = Math.min(200, Math.ceil(count - 0.02)) + (more ? 2 : 0)
  const end = { x: count - Math.floor(Math.max(0, count - 1e-6) / across) * across, y: Math.floor(Math.max(0, count - 1e-6) / across) }
  const hold = thing.hold ? [thing.hold].flat()[0] as string : null
  const range = hold ? Object.fromEntries(rangesOf(picture))[hold] : undefined
  const countAt = (numbers: Numbers) => amountOf(thing.count, worthOf(picture, { ...doing, ...numbers }, { checked: false }))
  return (
    <div className="d-row" data-look={look} data-named={thing.name ? '' : undefined}>
      {thing.name ? <span className="d-rowname" style={{ width: named || undefined }}>{fillWords(thing.name, real)}</span> : null}
      <div ref={box} className={`d-pieces ${color}`} style={{ width: across * stepX - gap + grip, height: lines * stepY - gap }}>
        {Array.from({ length: Math.max(shown, thing.tap ? most : 0) }, (_, i) => {
          const beyond = more && i >= count
          const part = beyond ? 1 : clamp(count - i, 0, 1)
          const whole = thing.tap ? (taken ? !on.includes(i) : on.includes(i)) : i < filled
          const place = { width: cell, height: cell * tall, ...(slab ? { left: '50%', marginLeft: -cell / 2, overflow: 'visible' } : {}), ...(beyond ? { opacity: i - count < 1 ? 0.4 : 0.14 } : {}), transform: `translate(${(i % across) * stepX}px, ${Math.floor(i / across) * stepY}px)` }
          const inside = (
            <svg viewBox={`-32 ${-32 * tall} 64 ${64 * tall}`} className={fresh ? 'd-drop' : undefined} data-empty={whole ? undefined : ''} style={fresh ? { animationDelay: `${Math.min(i, 12) * 60}ms` } : part < 1 ? { transform: `scale(${part})`, transformOrigin: '0 50%' } : undefined}>
              <g className="d-place"><Piece of={thing.of} /></g><g className="d-piece"><Piece of={thing.of} says={thing.says} slab={slab} /></g>
            </svg>
          )
          return tapped ? <button key={i} type="button" className="d-cell" style={place} {...tapped(i, `${thing.says ?? thing.of} ${i + 1} of ${most}`, across)}>{inside}</button> : <span key={i} className="d-cell" style={place}>{inside}</span>
        })}
        {hold && range ? <Hold {...handling} sheet={box} way="x" settled={look !== 'asking'} at={{ x: end.x * stepX + near, y: end.y * stepY + (cell * tall) / 2 }} stops={{ [hold]: { min: range.from, max: range.to, step: range.step } }} label={range.name ?? thing.name ?? `How many ${thing.of}s`}
          says={`${sayNumber(handling.values[hold]!)}${range.unit ? ` ${range.unit}` : ''}`}
          read={p => { const line = lines > 1 ? clamp(Math.floor(p.y / stepY), 0, lines - 1) : 0; return reach({ x: line * across + clamp((p.x - near) / stepX, 0, across), y: 0 }, [hold], picture, handling.values, numbers => ({ x: countAt(numbers), y: 0 })) }} /> : null}
      </div>
    </div>
  )
}

export function Bars({ thing, room, ...part }: Props<'bars'>) {
  const { picture, doing, handling } = part
  const { worth, real } = useWorth(part)
  const most = useMemo(() => mostOf(picture, thing.bars.map(bar => bar.value)) || 1, [picture, thing])
  const box = useRef<HTMLDivElement>(null)
  const over = room.names === 0
  const beside = room.names
  const end = (`${sayNumber(Math.round(most))}${thing.unit ?? ''}`.length + 1) * (room.phone ? 13 : 16) + (thing.bars.some(bar => bar.hold) ? 64 : 0)
  const wide = room.w - beside - end
  const tall = Math.max(24, Math.min(room.phone ? 40 : 60, room.h / thing.bars.length - (over ? 34 : 12)))
  const lineOf = tall + (over ? 34 : 12)
  const many = thing.bars.length > 2
  return (
    <div ref={box} className="d-bars" style={{ height: thing.bars.length * lineOf }}>
      {thing.bars.map((bar, i) => {
        const value = amountOf(bar.value, worth), number = amountOf(bar.value, real)
        const color = bar.color ? colorOf(bar, false) : many || i === 0 ? 'c-one' : 'c-two'
        const long = Math.max(0, (value / most) * wide)
        const hold = bar.hold ? [bar.hold].flat()[0] as string : null
        const range = hold ? Object.fromEntries(rangesOf(picture))[hold] : undefined
        const y = i * lineOf + (over ? 30 : 6)
        return (
          <div key={i} className={color}>
            <span className="d-rowname" style={over ? { top: y - 28, left: 0 } : { top: y, left: 0, width: beside - 16, lineHeight: `${tall}px` }}>{bar.name}</span>
            <span className="d-bar" style={{ top: y, left: beside, height: tall, width: wide, clipPath: `inset(0 ${Math.max(0, wide - long)}px 0 0 round 10px)` }}><i style={{ transform: `translateX(${long - wide}px)` }} /></span>
            <b className="d-barend" style={{ transform: `translate(${beside + long + (hold ? 58 : 12)}px, ${y}px)`, lineHeight: `${tall}px` }}>{sayNumber(Math.round(number * 100) / 100)}{thing.unit ? ` ${thing.unit}` : ''}</b>
            {hold && range ? <Hold {...handling} sheet={box} way="x" settled={part.look !== 'asking'} at={{ x: beside + long + 24, y: y + tall / 2 }} stops={{ [hold]: { min: range.from, max: range.to, step: range.step } }} label={range.name ?? bar.name} says={`${sayNumber(handling.values[hold]!)}${range.unit ? ` ${range.unit}` : ''}`}
              read={p => reach({ x: p.x - 24 - beside, y: 0 }, [hold], picture, handling.values, numbers => ({ x: (amountOf(bar.value, worthOf(picture, { ...doing, ...numbers }, { checked: false })) / most) * wide, y: 0 }))} /> : null}
          </div>
        )
      })}
    </div>
  )
}

export function Balance({ thing, room, ...part }: Props<'balance'>) {
  const { picture, doing } = part
  const { real } = useWorth(part)
  const weigh = (rows: RowThing[]) => rows.reduce((sum, row) => {
    const off = row.tap && Array.isArray(doing[row.tap]) ? (doing[row.tap] as number[]).length : 0
    return sum + (amountOf(row.count, real) - off) * (row.worth === undefined ? 1 : amountOf(row.worth, real))
  }, 0)
  const [left, right] = [weigh(thing.left), weigh(thing.right)]
  const off = right - left
  const lean = Math.abs(off) < 1e-6 ? 0 : Math.sign(off) * Math.min(9, 3 + (14 * Math.abs(off)) / Math.max(1, left, right))
  const { drawn: { lean: tilt = 0 } } = useDrawn({ lean }, true)
  const w = Math.min(room.w, 760), arm = w * 0.255
  const pan = w * 0.46
  const h = Math.max(140, Math.min(room.h - (thing.names ? 34 : 0), room.phone ? 330 : 430))
  const foot = Math.min(room.phone ? 70 : 92, h * 0.28)
  const top = h - foot - 14
  const drop = Math.sin(tilt * Math.PI / 180) * arm
  const sway = arm * Math.sin(9 * Math.PI / 180)
  const load = (rows: RowThing[], side: -1 | 1) => (
    <div className="d-load" style={{ width: pan, left: w / 2 + side * arm - pan / 2, bottom: h - top + 16 + (thing.names ? 34 : 0), transform: `translateY(${side * drop}px)` }}>
      {rows.map((row, i) => <Row key={i} {...part} taken thing={{ ...row, across: row.across ?? 5 }} room={{ w: pan - 12, h: (top - sway - 26) / rows.length, phone: room.phone, names: 0 }} />)}
    </div>
  )
  return (
    <div className="d-balance" style={{ width: w, height: h + (thing.names ? 34 : 0) }} data-lean={Math.sign(off)}>
      <svg width={w} height={h} aria-hidden="true">
        <path className="d-frame d-paper" d={`M${w / 2} ${top + 6}L${w / 2 - foot * 0.42} ${h - 4}H${w / 2 + foot * 0.42}Z`} />
        <path className="d-frame" d={`M${w / 2 - foot * 0.8} ${h - 4}H${w / 2 + foot * 0.8}`} />
        <path className="d-line" d={`M${w / 2 - arm} ${top - drop}L${w / 2 + arm} ${top + drop}`} />
        {([-1, 1] as const).map(side => <path key={side} className="d-line" d={`M${w / 2 + side * arm} ${top + side * drop}v-12M${w / 2 + side * arm - pan / 2} ${top + side * drop - 13}h${pan}`} />)}
        <circle className="d-frame d-paper" cx={w / 2} cy={top} r={8} />
      </svg>
      {load(thing.left, -1)}{load(thing.right, 1)}
      {thing.names ? thing.names.map((name, i) => <span key={i} className="d-rowname" style={{ left: w / 2 + (i ? arm : -arm), top: h - foot + 24, transform: 'translateX(-50%)' }}>{name}</span>) : null}
    </div>
  )
}

/** A number in words has the colour of what the learner changes it with. One that hangs on two colours has none. */
function liveColor(rule: string, picture: Picture): string | undefined {
  const colors = new Set([...partsOf(picture.draw)].flatMap(thing => {
    const by = [('hold' in thing && thing.hold) || [], ('tap' in thing && thing.tap) || []].flat() as string[]
    return by.some(name => dependsOn(rule, name, picture)) ? [colorOf(thing as { color?: 'blue' }, true) || 'c-one c-answer'] : []
  }))
  if (!colors.size) return dependsOn(rule, 'answer', picture) || rangesOf(picture).some(([name]) => dependsOn(rule, name, picture)) ? 'c-one c-answer d-live' : undefined
  return colors.size === 1 ? `${[...colors][0]} d-live` : 'd-live'
}

/** Words with live numbers in them: what the learner changes is in its colour. */
function Live({ text, ...part }: PartProps & { text: string }) {
  const { real } = useWorth(part)
  return text.split(/(\{[^{}]*\})/).filter(Boolean).map((piece, i) => {
    const [rule] = bracesIn(piece)
    if (rule === undefined) return /[$*`]/.test(piece) ? <Rich key={i} text={piece} /> : <span key={i}>{piece}</span>
    return <span key={i} className={liveColor(rule, part.picture)}>{fillWords(piece, real)}</span>
  })
}

export function Sum({ thing, room: _, ...part }: Props<'sum'>) {
  const { doing, handling, onTap } = part
  if (!thing.tap) return <p className="d-sum"><Live {...part} text={thing.says} /></p>
  const on = Array.isArray(doing[thing.tap]) ? doing[thing.tap] as number[] : []
  return (
    <p className="d-sum" role="radiogroup">
      {pickedParts(thing.says).map(({ text, piece }, i) => (piece === null ? <span key={i}><Live {...part} text={text} /></span> : (
        <button key={i} type="button" className="d-pick c-one c-answer" role="radio" aria-checked={on.includes(piece)} disabled={handling.locked} data-piece={piece} tabIndex={(on[0] ?? 0) === piece ? 0 : -1}
          onClick={() => onTap(thing.tap!, piece, true)}
          onKeyDown={event => { const by = ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 } as Record<string, number>)[event.key]; if (!by) return; event.preventDefault(); const next = event.currentTarget.parentElement!.querySelector<HTMLElement>(`[data-piece="${piece + by}"]`); next?.focus(); if (next) onTap(thing.tap!, piece + by, true) }}
        ><Live {...part} text={text} /></button>
      )))}
    </p>
  )
}

export function Card({ thing, room: _, ...part }: Props<'card'>) {
  if (thing.looks === 'shop') return (
    <div className={`d-card d-shop ${thing.color ? colorOf(thing, false) : ''}`} data-looks="shop">
      {thing.title ? <p className="d-sign"><Live {...part} text={thing.title} /></p> : null}
      <div className="d-front">
        <div className="d-prices">{thing.lines.map((line, i) => { const cut = line.search(/:\s/); return cut < 0 ? <p key={i}><Live {...part} text={line} /></p> : <p key={i}><span><Live {...part} text={line.slice(0, cut)} /></span><b><Live {...part} text={line.slice(cut + 1).trim()} /></b></p> })}</div>
        <svg className="d-door" viewBox="0 0 64 104" aria-hidden="true"><path className="d-frame d-body" d="M4 102V8Q4 2 10 2H54Q60 2 60 8V102" /><path className="d-frame d-paper" d="M16 16H48V52H16Z" /><circle className="d-full" cx={48} cy={66} r={4} /></svg>
      </div>
    </div>
  )
  return (
    <div className="d-card" data-looks={thing.looks}>
      {thing.title ? <p className="d-title"><Live {...part} text={thing.title} /></p> : null}
      {thing.lines.map((line, i) => {
        const cut = thing.looks === 'speech' || thing.looks === 'code' ? -1 : line.search(/:\s/)
        return cut < 0 ? <p key={i}><Live {...part} text={line} /></p> : <p key={i} className="d-split"><span><Live {...part} text={line.slice(0, cut)} /></span><b><Live {...part} text={line.slice(cut + 1).trim()} /></b></p>
      })}
    </div>
  )
}

const Mark = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path className="d-line" d={d} /></svg>
export function Table({ thing, room, ...part }: Props<'table'>) {
  const { doing, handling, onTap } = part
  const on = thing.tap && Array.isArray(doing[thing.tap]) ? doing[thing.tap] as number[] : []
  const tapped = usePainting(thing.tap, on, handling.locked, onTap)
  const down = thing.down.length > 0
  const tall = Math.max(38, Math.min(room.phone ? 54 : 66, room.h / (thing.cells.length + 1) - 6))
  let empty = -1
  return (
    <div className="d-table" role="table" style={{ gridTemplateColumns: `${down ? 'auto ' : ''}repeat(${thing.across.length}, minmax(0, 1fr))`, gridAutoRows: tall, '--wide': `${thing.across.length * (tall * 1.75) + (down ? 120 : 0)}px` } as CSSProperties}>
      {down ? <span /> : null}
      {thing.across.map((name, i) => <span key={i} className="d-head">{name}</span>)}
      {thing.cells.map((cells, y) => [
        down ? <span key={`d${y}`} className="d-head" data-side="">{thing.down[y] ?? ''}</span> : null,
        ...thing.across.map((name, x) => {
          const cell = (cells[x] ?? '').trim()
          const key = `${x} ${y}`
          if (/^[x✗×]$/i.test(cell)) return <span key={key} className="d-tablecell" role="img" aria-label="crossed out"><Mark d="M6 6L18 18M18 6L6 18" /></span>
          if (/^(ok|✓|yes)$/i.test(cell)) return <span key={key} className="d-tablecell c-one" role="img" aria-label="ticked"><Mark d="M5 13L10 18L19 7" /></span>
          if (cell || !tapped) return <span key={key} className="d-tablecell"><Live {...part} text={cell} /></span>
          empty += 1
          return <button key={key} type="button" className="d-tablecell c-one c-answer" {...tapped(empty, `${thing.down[y] ? `${thing.down[y]}, ` : ''}${name}`, thing.across.length)}><i /></button>
        }),
      ])}
    </div>
  )
}

export function BlockView(props: PartProps & { thing: Block; room: Room }) {
  switch (props.thing.type) {
    case 'row': return <Row {...props} thing={props.thing} />
    case 'bars': return <Bars {...props} thing={props.thing} />
    case 'balance': return <Balance {...props} thing={props.thing} />
    case 'sum': return <Sum {...props} thing={props.thing} />
    case 'card': return <Card {...props} thing={props.thing} />
    case 'table': return <Table {...props} thing={props.thing} />
  }
}
