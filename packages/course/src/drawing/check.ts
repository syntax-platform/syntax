// What is wrong with a drawing, found by trying it: every fault says what to write instead.
import { evaluate, namesIn, ruleType, type RuleType } from '../lesson-types/formula.js'
import { sayNumber } from '../said-number.js'
import type { Amount, BeamThing, Picture, Place, Thing } from './schema.js'
import { amountOf, beginDoing, bracesIn, doingsIn, doingsOf, isRange, MOST_DOINGS, MOST_PICKED, partsOf, pickedParts, placeOf, rangesOf, ruleOf, solve, stopsOf, tapsOf, valuesOf, worthOf, type Doing } from './machine.js'

export const drawingFixes = {
  'drawing-name': 'Use a name that stands in "values", or add it there.',
  'drawing-formula': 'Write a formula of the names in "values".',
  'drawing-value': 'Give it a number, or write its formula so that it always has one.',
  'drawing-range': 'Give "to" a number above "from", and a "step" that fits between them.',
  'drawing-hold': 'Put "hold" on the thing that this value moves.',
  'drawing-still': 'Use the value in the place or the size of the thing that is held.',
  'drawing-tap': 'Give what is tapped a fixed number of pieces, such as "count": 8.',
  'drawing-flat': 'Write the numbers so that it is about as wide as it is high, or up to three times as wide.',
  'drawing-together': 'Let one thing be held for both, such as a point there: "hold": ["a", "b"].',
  'drawing-small': 'Let the values move less far.',
  'drawing-twice': 'Put "hold" on the row itself and leave the other thing out.',
  'drawing-row': 'Give "says" one for each piece.',
  'drawing-goal': 'Write the goal as a test that something the learner does can meet, such as "a = 90".',
  'drawing-goal-met': 'Give the value another "start".',
  'drawing-many': 'Use bigger steps, or fewer things to change.',
}
type Code = keyof typeof drawingFixes
export interface Fault { path: (string | number)[]; code: Code; message: string; fix: string }

const DRAWS_WITH: Record<string, true> = { from: true, to: true, at: true, r: true, wide: true, high: true, far: true, count: true, across: true, filled: true, arrow: true, value: true, angle: true, places: true, worth: true, y: true, hung: true, hand: true, was: true }

/** Every amount in a thing, with where it stands. */
function* amountsIn(value: unknown, path: (string | number)[]): Generator<{ amount: Amount; path: (string | number)[] }> {
  if (typeof value === 'number' || typeof value === 'string') yield { amount: value, path }
  else if (Array.isArray(value)) for (const [i, one] of value.entries()) yield* amountsIn(one, [...path, i])
  else if (value && typeof value === 'object') for (const [key, one] of Object.entries(value)) if (DRAWS_WITH[key] && !(key === 'across' && Array.isArray(one))) yield* amountsIn(one, [...path, key])
}

/** A mark that is not on the beam. */
function beamFault(picture: Picture, beam: BeamThing): string | null {
  for (const [name, range] of [...rangesOf(picture), ['', { from: 0, to: 0, step: 1 }] as const]) for (const value of [range.from, stopsOf(range).at(-1)!]) {
    const worth = worthOf(picture, { ...beginDoing(picture), ...(name ? { [name]: value } : {}) }, { checked: false })
    for (const amount of [beam.hung, ...beam.weights.map(weight => weight.at)]) { const mark = amountOf(amount, worth); if (!(mark >= 0 && mark <= beam.long)) return `"${amount}" comes to ${sayNumber(mark)}, and the beam has marks from 0 to ${beam.long}.` }
  }
  return null
}

export function drawingFaults(picture: Picture, goal?: string, texts: { path: (string | number)[]; text?: string; rule?: string }[] = [], at: (string | number)[] = ['picture']): Fault[] {
  const faults: Fault[] = []
  const say = (code: Code, path: (string | number)[], message: string, fix: string = drawingFixes[code]) => { faults.push({ path, code, message, fix }) }
  const types = new Map<string, RuleType>([['checked', 'test'], ['solved', 'test'], ['answer', 'number']])
  const taps = tapsOf(picture)
  const ranges = rangesOf(picture)
  const parts = [...partsOf(picture.draw)]
  if (parts.some(thing => thing.type === 'beam' || thing.type === 'balance')) types.set('level', 'test')

  for (const { name, count } of taps) {
    if (types.has(name) || (Object.hasOwn(picture.values, name) && !isRange(picture.values[name]!))) say('drawing-name', at, `"${name}" is tapped and also a name in "values", or tapped twice.`, `Take "${name}" out of "values": "tap" makes the name by itself.`)
    types.set(name, 'number')
    if (!Number.isInteger(count) || count < 1 || count > 60) say('drawing-tap', at, `What is tapped as "${name}" has no fixed number of pieces.`)
    else for (let i = 1; i <= count; i += 1) types.set(`${name}_${i}`, 'number')
  }
  const reading = (text: string, path: (string | number)[], want: 'number' | 'test' | 'any', extra?: string): boolean => {
    try {
      const known = extra ? new Map([...types, [extra, 'number' as const]]) : types
      const type = ruleType(ruleOf(text), known)
      if (want === 'test' && type !== 'test') { say('drawing-formula', path, `"${text}" is not true or false.`, `Compare it with something: "${text} = 1".`); return false }
      if (want === 'number' && type !== 'number') { say('drawing-formula', path, `"${text}" is not a number.`, 'Write a formula that gives a number.'); return false }
      return true
    } catch (error) {
      const message = (error as Error).message
      say(/is not a name/.test(message) ? 'drawing-name' : 'drawing-formula', path, `"${text}" cannot be read. ${message}`)
      return false
    }
  }

  for (const [name, value] of valuesOf(picture)) {
    const path = [...at, 'values', name]
    // A range for what is tapped says nothing new.
    if (isRange(value) && taps.some(tap => tap.name === name)) continue
    if (isRange(value)) {
      if (value.to <= value.from) say('drawing-range', path, `"${name}" goes from ${value.from} to ${value.to}, so it cannot move.`)
      else if (stopsOf(value).length < 2) say('drawing-range', path, `A step of ${value.step} is longer than the whole way from ${value.from} to ${value.to}.`)
      else if (stopsOf(value).length > 500) say('drawing-range', path, `"${name}" has ${stopsOf(value).length} steps, and a hand cannot find one among so many.`, `Use a bigger step, such as ${Number(((value.to - value.from) / 50).toPrecision(1))}.`)
      else if (value.start !== undefined && !stopsOf(value).some(stop => Math.abs(stop - value.start!) < 1e-9)) say('drawing-range', [...path, 'start'], `"${name}" starts at ${value.start}, which is not one of its steps.`, `Start at ${stopsOf(value).reduce((a, b) => (Math.abs(b - value.start!) < Math.abs(a - value.start!) ? b : a))}, or change "from" and "step".`)
      types.set(name, 'number')
    } else {
      if (typeof value === 'string') reading(value, path, 'any')
      let type: RuleType = 'number'
      try { if (typeof value === 'string') type = ruleType(ruleOf(value), types) } catch { /* Said already. */ }
      types.set(name, type)
    }
  }

  const holds: { names: string[]; thing: object; path: (string | number)[] }[] = []
  const walk = (things: readonly Thing[], path: (string | number)[]) => things.forEach((thing, i) => {
    const here = [...path, i]
    const one = (part: Record<string, unknown>, where: (string | number)[]) => {
      if (typeof part.when === 'string') reading(part.when, [...where, 'when'], 'test')
      if (typeof part.on === 'string') reading(part.on, [...where, 'on'], 'any')
      if (typeof part.more === 'string') reading(part.more, [...where, 'more'], 'any')
      if (part.hold) holds.push({ names: [part.hold].flat() as string[], thing: part, path: where })
      for (const key of ['name', 'says', 'title']) if (typeof part[key] === 'string') bracesIn(part[key] as string).forEach(rule => reading(rule, [...where, key], 'any'))
      for (const key of ['lines', 'says']) if (Array.isArray(part[key])) (part[key] as string[]).forEach((text, n) => bracesIn(text).forEach(rule => reading(rule, [...where, key, n], 'any')))
      for (const { amount, path: spot } of amountsIn(part, where)) if (typeof amount === 'string') reading(amount, spot, 'number', part.type === 'curve' && spot.at(-1) === 'y' ? 'x' : undefined)
    }
    if (thing.type === 'turn') {
      for (const { amount, path: spot } of amountsIn({ at: thing.at, angle: thing.angle }, here)) if (typeof amount === 'string') reading(amount, spot, 'number')
      return walk(thing.draw as Thing[], [...here, 'draw'])
    }
    if (thing.type === 'beside') return walk(thing.draw as Thing[], [...here, 'draw'])
    if (thing.type === 'balance') { walk(thing.left, [...here, 'left']); return walk(thing.right, [...here, 'right']) }
    if (thing.type === 'curve' && Object.hasOwn(picture.values, 'x')) say('drawing-name', [...here, 'y'], 'A curve counts its own way across as x, and "x" is also a name in "values".', 'Give the value another name.')
    if (thing.type === 'bars') return thing.bars.forEach((bar, n) => one(bar, [...here, 'bars', n]))
    if (thing.type === 'beam') thing.weights.forEach((weight, n) => one({ ...weight, type: 'weight' }, [...here, 'weights', n]))
    if (thing.type === 'sum' && thing.tap && !pickedParts(thing.says).some(part => part.piece !== null)) say('drawing-tap', [...here, 'says'], 'Nothing in this line can be tapped.', 'Put [ ] round each part that can be tapped: "[5] × [3] + [20]".')
    if (thing.type === 'row' && Array.isArray(thing.says) && typeof thing.count === 'number' && thing.says.length !== thing.count) say('drawing-row', [...here, 'says'], `There are ${thing.count} pieces, and "says" has ${thing.says.length}.`)
    if (thing.type === 'row' && thing.of === 'part' && thing.hold && typeof thing.count === 'string') say('drawing-still', [...here, 'hold'], 'A bar of parts is always as long, whatever its count, so its end cannot be pulled.', 'Give "count" a number and let "filled" change.')
    if (thing.type === 'table') thing.cells.forEach((cells, n) => { if (cells.length !== thing.across.length) say('drawing-value', [...here, 'cells', n], `This row has ${cells.length} cells, and there are ${thing.across.length} names across.`, `Give it ${thing.across.length} cells. "" is an empty one.`) })
    one(thing as unknown as Record<string, unknown>, here)
  })
  walk(picture.draw, [...at, 'draw'])

  for (const { names, path } of holds) for (const name of names) if (!ranges.some(([one]) => one === name)) say('drawing-hold', [...path, 'hold'], `"${name}" is not a value that can move.`, `Give it a range in "values": "${name}": {"from": 0, "to": 10, "step": 1}.`)
  if (goal !== undefined) reading(goal, ['goal'], 'test')
  for (const { path, text, rule } of texts) {
    if (text) bracesIn(text).forEach(one => reading(one, path, 'any'))
    if (rule) reading(rule, path, 'test')
  }
  if (faults.length) return faults

  // From here on every formula can be read, so the drawing can be tried.
  const start = beginDoing(picture)
  const tries: Doing[] = [start, ...ranges.flatMap(([name, range]) => { const stops = stopsOf(range); return [stops[0]!, stops[Math.floor(stops.length / 2)]!, stops.at(-1)!].map(value => ({ ...start, [name]: value })) })]
  for (const { names, thing, path } of holds) for (const name of names) {
    const [low, high] = [0, 1].map(end => { const range = ranges.find(([one]) => one === name)![1]; const worth = worthOf(picture, { ...start, [name]: end ? stopsOf(range).at(-1)! : range.from }, { checked: false }); return [...amountsIn({ ...thing, worth: undefined }, [])].map(({ amount }) => amountOf(amount, worth)).join() })
    if (low === high) say('drawing-still', path, `"${name}" is held here, and nothing of this thing moves with it.`, (thing as { type?: string }).type === 'row' ? `Pulling a row changes how many there are, so write "${name}" into "count", "across", "filled" or "arrow".${[(thing as { worth?: Amount }).worth].some(worth => typeof worth === 'string') ? ' How heavy a piece is cannot be seen or pulled: let the learner pull how many ones lie on the other side.' : ''}` : `Write "${name}" into its place or its size.`)
  }
  for (const [name] of ranges) if (!holds.some(hold => hold.names.includes(name))) say('drawing-hold', [...at, 'values', name], `Nothing can be taken hold of to change "${name}".`, `Add "hold": "${name}" to the thing that moves with it.${holds.length ? ` If "${name}" only follows from "${holds[0]!.names[0]}", write it in "values" as a formula in place of the range: "${name}": "2 * ${holds[0]!.names[0]}".` : ''}`)

  const pointed = [...partsOf(picture.draw)].flatMap(thing => (thing.type === 'row' && typeof thing.arrow === 'string' && !thing.hold ? [...namesIn(ruleOf(thing.arrow)).names] : []))
  for (const { names, thing, path } of holds) if ((thing as { type?: string }).type !== 'row' && names.some(name => pointed.includes(name))) say('drawing-twice', [...path, 'hold'], `"${names[0]}" already moves the arrow of a row, and here is a second thing for it that stands apart.`, `Put "hold": "${names[0]}" on the row itself and leave this one out.`)
  const heldAt = holds.flatMap(({ names, thing, path }) => {
    const place = ((thing as { type?: string }).type === 'line' || (thing as { type?: string }).type === 'arrow' ? (thing as { to?: Place }).to : (thing as { at?: Place }).at)
    return place && typeof place === 'object' ? [{ names, path, at: placeOf(place, worthOf(picture, start, { checked: false })) }] : []
  })
  heldAt.forEach((one, i) => { const other = heldAt.slice(0, i).find(before => Math.hypot(before.at[0] - one.at[0], before.at[1] - one.at[1]) < 1e-6); if (other) say('drawing-together', [...one.path, 'hold'], `What is held for "${one.names.join('" and "')}" stands exactly on what is held for "${other.names.join('" and "')}", so only one can be taken.`, `Let one thing be held for both, such as a point there: "hold": ${JSON.stringify([...new Set([...other.names, ...one.names])].slice(0, 2))}.`) })

  const spread = { x: [Infinity, -Infinity], y: [Infinity, -Infinity] }
  const reachIn = (things: readonly Thing[], path: (string | number)[]) => things.forEach((thing, i) => {
    if ('when' in thing && thing.when) return
    if (thing.type === 'balance' || thing.type === 'beside' || thing.type === 'turn' || thing.type === 'curve') return
    for (const doing of tries) {
      const worth = worthOf(picture, doing, { checked: false })
      for (const { amount, path: spot } of amountsIn(thing.type === 'bars' ? { places: thing.bars.map(bar => bar.value) } : thing, [...path, i])) {
        const value = typeof amount === 'string' && namesIn(ruleOf(amount)).names.has('answer') ? 0 : amountOf(amount, worth)
        if (!Number.isFinite(value)) { say('drawing-value', spot, `"${amount}" cannot be worked out${ranges.length ? ` when ${ranges.map(([name]) => `${name} is ${doing[name]}`).join(' and ')}` : ''}. Is something divided by 0?`); return }
        if (spot.at(-1) === 'across' && value < 1) { say('drawing-value', spot, `"${amount}" comes to ${sayNumber(value)}, and at least 1 stands in a line.`, 'Change the range, or write max(1, ...) round it.'); return }
        if (['count', 'wide', 'high', 'r', 'filled'].includes(String(spot.at(-1))) && value < 0) { say('drawing-value', spot, `"${amount}" comes to ${sayNumber(value)}, and ${spot.at(-1) === 'count' ? 'a number of things' : 'a size'} cannot be below 0.`, 'Change the range, or write max(0, ...) round it.'); return }
      }
      for (const key of ['at', 'from', 'to'] as const) {
        const place = (thing as Record<string, unknown>)[key] as Place | undefined
        if (!place || typeof place !== 'object') continue
        const [x, y] = placeOf(place, worth)
        spread.x = [Math.min(spread.x[0]!, x), Math.max(spread.x[1]!, x)]
        spread.y = [Math.min(spread.y[0]!, y), Math.max(spread.y[1]!, y)]
      }
    }
  })
  reachIn(picture.draw, [...at, 'draw'])
  const [wide, high] = [spread.x[1]! - spread.x[0]!, spread.y[1]! - spread.y[0]!]
  if (ranges.length === 2 && !faults.length) {
    const size = (doing: Doing) => {
      const worth = worthOf(picture, doing, { checked: false }), xs: number[] = [], ys: number[] = []
      for (const thing of picture.draw) if (!('when' in thing && thing.when)) for (const key of ['at', 'from', 'to'] as const) {
        const place = (thing as Record<string, unknown>)[key] as Place | undefined
        if (place && typeof place === 'object') { const [x, y] = placeOf(place, worth); xs.push(x); ys.push(y) }
      }
      return xs.length ? { wide: Math.max(...xs) - Math.min(...xs), high: Math.max(...ys) - Math.min(...ys) } : { wide: 0, high: 0 }
    }
    const [a, b] = ranges.map(([name, range]) => ({ name, ends: [range.from, stopsOf(range).at(-1)!] })) as [{ name: string; ends: number[] }, { name: string; ends: number[] }]
    const most = a.ends.flatMap(one => b.ends.map(two => size({ ...start, [a.name]: one, [b.name]: two }))).reduce((all, one) => ({ wide: Math.max(all.wide, one.wide), high: Math.max(all.high, one.high) }))
    const first = size(start)
    if (Math.max(first.wide / 1.6, first.high) < 0.3 * Math.max(most.wide / 1.6, most.high)) say('drawing-small', [...at, 'values'], `The drawing starts ${sayNumber(Math.round(first.wide * 10) / 10)} across and ${sayNumber(Math.round(first.high * 10) / 10)} up, and can grow to ${sayNumber(Math.round(most.wide * 10) / 10)} across and ${sayNumber(Math.round(most.high * 10) / 10)} up. It is drawn small enough for that, so it is tiny at first.`, 'Let the values move less far, or start nearer to the largest.')
  }
  // A number line may be as long as it likes. A line that climbs has to be seen to climb.
  const climbs = parts.some(thing => ['line', 'arrow', 'angle', 'grid'].includes(thing.type)) && !parts.some(thing => ['curve', 'circle', 'box', 'shape', 'turn', 'ruler'].includes(thing.type))
  if (climbs && wide > 0 && high > 0 && (wide / high > 12 || high / wide > 4)) say('drawing-flat', [...at, 'draw'], `The drawing goes ${sayNumber(wide)} across and ${sayNumber(high)} up on one scale, so it would be a thin strip.`)

  if (goal !== undefined && !faults.length) {
    const rule = ruleOf(goal)
    const used = namesIn(rule).names
    if (!ranges.length && !taps.length) { say('drawing-goal', ['goal'], 'There is nothing to take hold of or to tap.', 'Give a value a range and put "hold" on what it moves, or put "tap" on a row, a circle or a table.'); return faults }
    const count = doingsIn(picture, rule)
    if (count > MOST_DOINGS) { say('drawing-many', at, `The learner could do ${sayNumber(count)} different things, and at most ${sayNumber(MOST_DOINGS)} can be tried.`); return faults }
    const big = taps.find(tap => tap.count > MOST_PICKED && !tap.one && [...used].some(name => name.startsWith(`${tap.name}_`)))
    if (big) { say('drawing-many', ['goal'], `A goal can say which pieces of at most ${MOST_PICKED}, and "${big.name}" has ${big.count}.`, `Ask how many: "${big.name} = 6".`); return faults }
    if (evaluate(rule, worthOf(picture, start, { checked: false })) === true) say('drawing-goal-met', ['goal'], 'The drawing starts as the goal asks, so there is nothing to do.')
    const beam = parts.find(thing => thing.type === 'beam')
    if (beam) {
      const off = beamFault(picture, beam)
      if (off) { say('drawing-value', [...at, 'draw'], off, `Keep every mark from 0 to ${beam.long}.`); return faults }
      for (const doing of doingsOf(picture, rule)) {
        const worth = worthOf(picture, doing, { checked: false })
        if (evaluate(rule, worth) !== true || worth.level) continue
        say('drawing-goal', ['goal'], `"${goal}" is right where the beam tips over${ranges.length ? `: ${ranges.map(([name]) => `${name} = ${doing[name]}`).join(', ')}` : ''}.`, 'Write "goal": "level".')
        return faults
      }
    }
    const found = solve(picture, goal)
    if (!found.right) {
      const worth = worthOf(picture, found.nearest, { checked: false })
      const names = [...used].filter(name => Object.hasOwn(worth, name))
      say('drawing-goal', ['goal'], `Nothing the learner can do makes "${goal}" true. The nearest is ${names.map(name => `${name} = ${typeof worth[name] === 'number' ? sayNumber(Math.round(Number(worth[name]) * 1000) / 1000) : String(worth[name])}`).join(' and ')}.`, 'Ask for that, or change a range, a step or a formula.')
    } else if (found.rights === found.all) say('drawing-goal', ['goal'], `"${goal}" is true whatever the learner does.`)
  }
  return faults
}
