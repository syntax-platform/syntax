// A bar on a thread, with weights on it. Two pegs keep it level until the check takes them away: then it does what such a
// bar does, and the picture has said whether it holds before any word is read.
import { useMemo, useRef, useState } from 'react'
import { amountOf, pullsOf, rangesOf, sayNumber, worthOf, type BeamThing } from '@syntax-platform/course'
import type { Room } from './Blocks'
import { Hold } from './Hold'
import { clamp, QUICK, useDrawn, type Feel, type Numbers } from './hand'
import { reach, someDoings } from './laid'
import { colorOf, type PartProps } from './Scene'
import { partQuiet } from './light'
import { SYMBOLS } from './symbols'

type Values = ReturnType<typeof worthOf>
const RAD = Math.PI / 180
/** Slow at first, then faster, and at rest within a second. */
const TIPS: Feel = [46, 11.6]
/** It holds: a tremble that dies away. */
const HOLDS: Feel = [210, 8, 17]
const BACK: Feel = [420, 41]

/** How far it tips, in degrees: the further off, the further down. */
const tipOf = (thing: BeamThing, worth: Values) => {
  const [left, right] = pullsOf(thing, worth)
  return Math.abs(left - right) < 1e-6 ? 0 : Math.sign(right - left) * (4 + 14 * Math.abs(right - left) / Math.max(left, right))
}

export function Beam({ thing, room, picture, drawn, doing, look, handling, lights }: PartProps & { thing: BeamThing; room: Room }) {
  const { long, weights } = thing
  const checked = look !== 'asking'
  const now = worthOf(picture, drawn, { checked }), real = worthOf(picture, doing, { checked })
  const tip = checked ? tipOf(thing, real) : 0
  const { drawn: { tilt = 0 } } = useDrawn({ tilt: tip }, look === 'asking' ? BACK : tip ? TIPS : look === 'right' ? HOLDS : QUICK)
  // What a wrong try did stays behind it, pale, while the next one is made.
  const [before, setBefore] = useState<{ hung: number; tip: number } | null>(null)
  if (look === 'again' && before?.hung !== amountOf(thing.hung, real)) setBefore({ hung: amountOf(thing.hung, real), tip })
  const box = useRef<HTMLDivElement>(null)

  const w = Math.min(room.w, room.phone ? 400 : 700)
  const heavy = Math.max(...weights.map(one => one.weighs))
  // One that is moved, or that has another close by, hangs lower than the rest.
  const lows = useMemo(() => weights.reduce<number[]>((all, one, i) => {
    const near = weights.findIndex((other, n) => n < i && typeof one.at === 'number' && typeof other.at === 'number' && Math.abs(one.at - other.at) < 2)
    return [...all, one.hold ? 1 : near >= 0 ? (all[near] ? 0 : 1) : 0]
  }, []), [weights])
  const plan = useMemo(() => {
    const doings = someDoings(picture).map(some => worthOf(picture, some, { checked: true }))
    const size = (weighs: number) => Math.min(room.phone ? 66 : 96, (w / long) * 1.9) * (0.76 + 0.24 * weighs / heavy)
    const largest = size(heavy), string = room.phone ? 16 : 22
    const step = (w - largest - 8) / long
    const hang = weights.map((one, i) => string + (lows[i] ? largest + 6 : 0) + size(one.weighs))
    // Everything it can come to has its room from the start.
    let up = 0, down = 0
    for (const worth of doings) {
      const from = amountOf(thing.hung, worth), sin = Math.sin(tipOf(thing, worth) * RAD) * step
      up = Math.max(up, sin * (from + 0.4), -sin * (long - from + 0.4))
      weights.forEach((one, i) => { down = Math.max(down, hang[i]!, hang[i]! + (amountOf(one.at, worth) - from) * sin) })
    }
    const said = room.phone ? 40 : 54
    const above = Math.max(up + 26, handling.locked && !thing.hold ? 40 : 74)
    const k = Math.min(1, room.h / (above + down + said + 18))
    return { step: step * k, above: above * k, down: down * k, said, k, size: (weighs: number) => size(weighs) * k, hang: hang.map(one => one * k) }
  }, [picture, thing, weights, lows, w, room.h, room.phone, long, heavy, handling.locked])
  const { step, above, down, said, size, hang } = plan
  const height = above + down + said + 18
  const X = (mark: number) => (w - long * step) / 2 + mark * step
  const y = above
  const hung = amountOf(thing.hung, now)
  const over = step * 0.36
  const end = (mark: number, turn: number, from = hung) => ({ x: X(from) + (mark - from) * step * Math.cos(turn * RAD), y: y + (mark - from) * step * Math.sin(turn * RAD) })
  const bar = (from: number, turn: number) => `translate(${X(from)} ${y}) rotate(${turn})`

  const ranges = Object.fromEntries(rangesOf(picture))
  const grip = (name: string | undefined, amount: typeof thing.hung, at: { x: number; y: number }, label: string, self?: { w: number; h: number }) => {
    const range = name && ranges[name]
    if (!range) return null
    return <Hold {...handling} sheet={box} way="x" at={at} settled={checked} self={self} stops={{ [name]: { min: range.from, max: range.to, step: range.step } }} label={range.name ?? label} says={`${sayNumber(handling.values[name]!)}${range.unit ? ` ${range.unit}` : ''}`}
      read={finger => reach({ x: finger.x, y: 0 }, [name], picture, handling.values, (numbers: Numbers) => ({ x: X(amountOf(amount, worthOf(picture, { ...doing, ...numbers }, { checked: false }))), y: 0 }))} />
  }
  const quiet = partQuiet(lights, thing)
  const held = [thing.hold].flat()[0]

  const sides = ([-1, 1] as const).map(side => {
    const from = amountOf(thing.hung, real)
    const mine = weights.map(one => ({ weighs: one.weighs, far: (amountOf(one.at, real) - from) * side })).filter(one => one.far > 1e-9)
    const sum = mine.reduce((all, one) => all + one.weighs * one.far, 0)
    return { side, sum, text: mine.length ? `${mine.map(one => `${sayNumber(one.weighs)} × ${sayNumber(one.far)}`).join(' + ')} = ` : '' }
  })
  // What each side pulls is written just under where the weights have come to hang.
  const under = above + Math.max(...weights.map((one, i) => hang[i]! + (amountOf(one.at, real) - amountOf(thing.hung, real)) * step * Math.sin(tip * RAD))) + 14
  const most = Math.max(...sides.map(one => one.sum))
  return (
    <div ref={box} className="d-beam" style={{ width: w, height }}>
      <svg width={w} height={height} aria-hidden="true">
        <path {...quiet} className="d-frame c-pale" d={`M${X(0) - over} 3H${X(long) + over}`} />
        {before && look === 'asking' ? <g className="d-before"><path className="d-frame" d={`M${X(before.hung)} 3V${y}`} /><path className="d-line" transform={bar(before.hung, before.tip)} d={`M${-before.hung * step - over} 0H${(long - before.hung) * step + over}`} /></g> : null}
        {[0, long].map(mark => { const side = mark ? 1 : -1, x = X(mark) + side * (over - 5); return <path key={mark} className="d-full d-peg" data-gone={checked || undefined} d={`M${x} ${y + 7}l${side * 9} 13h${side * -18}Z`} /> })}
        <g {...quiet} className={held ? 'c-one c-answer' : undefined}><path className="d-frame" d={`M${X(hung)} 3V${y}`} /></g>
        <g {...quiet} transform={bar(hung, tilt)}>
          <path className="d-beambar" d={`M${-hung * step - over} 0H${(long - hung) * step + over}`} />
          {Array.from({ length: long + 1 }, (_, mark) => <circle key={mark} className="d-mark" cx={(mark - hung) * step} r={room.phone ? 3 : 3.6} />)}
        </g>
        {/* The lower ones first: their threads pass behind the others. */}
        {weights.map((one, i) => ({ one, i })).sort((a, b) => lows[b.i]! - lows[a.i]!).map(({ one, i }) => {
          const at = end(amountOf(one.at, now), tilt), s = size(one.weighs) / 64
          return <g key={i} {...partQuiet(lights?.has(thing) ? null : lights, one)} className={colorOf(one, false)} transform={`translate(${at.x} ${at.y})`}><path className="d-frame" d={`M0 0V${hang[i]! - 55 * s}`} /><g transform={`translate(0 ${hang[i]}) scale(${s})`}>{SYMBOLS.weight(true, sayNumber(one.weighs))}</g></g>
        })}
        <circle className="d-full" cx={X(hung)} cy={y} r={6} />
      </svg>
      {held ? grip(held, thing.hung, { x: X(hung), y: Math.max(33, y * 0.48) }, 'Where the thread holds it') : null}
      {weights.map((one, i) => { const name = [one.hold].flat()[0], at = end(amountOf(one.at, now), tilt), s = size(one.weighs); return name ? <div key={i}>{grip(name, one.at, { x: at.x, y: at.y + hang[i]! - s * 0.45 }, `The weight of ${one.weighs}`, { w: Math.max(56, s), h: Math.max(56, s) })}</div> : null })}
      {checked ? sides.map(({ side, sum, text }) => <p key={side} className={`d-pulls${sum === most ? ' c-one c-answer' : ''}`} style={{ top: under, ...(side < 0 ? { left: 0, right: '50%' } : { left: '50%', right: 0 }) }}>{text}<b>{sayNumber(sum)}</b></p>) : null}
      <span className="sx-page-said" role="status">{checked ? `${tip ? `It tips to the ${tip > 0 ? 'right' : 'left'}.` : 'It stays level.'} Left ${sides[0]!.text}${sayNumber(sides[0]!.sum)}, right ${sides[1]!.text}${sayNumber(sides[1]!.sum)}.` : ''}</span>
    </div>
  )
}
