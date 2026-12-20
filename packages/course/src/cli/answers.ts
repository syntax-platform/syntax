// How each kind of question is answered with the keys of a terminal. An answer area draws itself, takes
// keys and gives the value the lesson engine judges. It never knows whether it is right.
import type { BuildFromTilesInput, TilesState } from '../parts/build-from-tiles/declaration.js'
import { says } from '../parts/build-from-tiles/declaration.js'
import type { KeypadInput, KeypadState } from '../parts/keypad/declaration.js'
import { asTyped } from '../parts/keypad/entry.js'
import { shuffled, type ChooseManyInput, type ChooseOneInput, type MatchPairsInput, type PlotInput, type PutInOrderInput } from '../kinds.js'
import type { LessonAction } from '../lesson.js'
import { chart } from './chart.js'
import { bold, CONFETTI, dim, pad, width, type Key } from './terminal.js'
import { maths, rich } from './words.js'

type Colour = (text: string) => string
export interface AnswerArea {
  /** `still` is an answer already judged: drawn in the given colour, with nothing to move. */
  lines(colour: Colour, still: boolean): string[]
  key(key: Key): void
  send(): LessonAction
  /** Takes the answer the engine holds: a saved one, or the right one when it is shown. */
  show(answer: unknown): void
  help: string
}

const answer = (value: unknown): LessonAction => ({ type: 'answer', value })
const move = (at: number, by: number, count: number) => (at + by + count) % count

function chooseOne(q: ChooseOneInput, tried: readonly unknown[]): AnswerArea {
  const closed = (i: number) => tried.includes(q.choices[i]!.id)
  let at = Math.max(0, q.choices.findIndex((_, i) => !closed(i)))
  const step = (by: number) => { do at = move(at, by, q.choices.length); while (closed(at)) }
  return {
    help: '↑ ↓ Move',
    lines: (colour, still) => q.choices.map(({ label }, i) =>
      closed(i) && !(still && i === at) ? dim(`  ✗ ${rich(label)}`) : i === at ? colour(`❯ ${still ? '●' : '○'} `) + bold(rich(label)) : `  ○ ${rich(label)}`),
    key({ name, sequence }) {
      if (name === 'up') step(-1)
      if (name === 'down') step(1)
      const picked = Number(sequence) - 1
      if (q.choices[picked] && !closed(picked)) at = picked
    },
    send: () => answer(q.choices[at]!.id),
    show: value => { const found = q.choices.findIndex(choice => choice.id === value); if (found >= 0) at = found },
  }
}

function chooseMany(q: ChooseManyInput): AnswerArea {
  let at = 0
  let chosen: string[] = []
  return {
    help: '↑ ↓ Move   Space Choose',
    lines: (colour, still) => q.choices.map(({ id, label }, i) => {
      const on = chosen.includes(id)
      return `${!still && i === at ? colour('❯') : ' '} ${on ? colour('■') : '□'} ${on ? bold(rich(label)) : rich(label)}`
    }),
    key({ name, sequence }) {
      if (name === 'up') at = move(at, -1, q.choices.length)
      if (name === 'down') at = move(at, 1, q.choices.length)
      if (q.choices[Number(sequence) - 1]) at = Number(sequence) - 1
      const { id } = q.choices[at]!
      if (name === 'space' || /[1-9]/.test(sequence)) chosen = chosen.includes(id) ? chosen.filter(other => other !== id) : [...chosen, id]
    },
    send: () => answer(chosen),
    show: value => { chosen = [...value as string[]] },
  }
}

/** Put in order, and match pairs, which is putting the right-hand sides in the order of the left. */
function arrange(items: { id: string; label: string }[], beside: string[] | null, send: (order: string[]) => unknown, read: (answer: unknown) => string[]): AnswerArea {
  let order = shuffled({ items }, items.reduce((seed, { id }) => seed * 31 + id.length + id.charCodeAt(0), 7))
  let at = 0
  let held = false
  const label = (id: string) => rich(items.find(item => item.id === id)!.label)
  const column = Math.max(0, ...(beside ?? []).map(width))
  return {
    help: '↑ ↓ Move   Space Pick Up or Put Down',
    lines: (colour, still) => order.map((id, i) => {
      const here = !still && i === at
      const front = beside ? `${pad(beside[i]!, column)} ${dim('─')}` : dim(`${i + 1}`)
      return `${front} ${here ? colour(held ? '◆' : '❯') : ' '} ${still ? colour(label(id)) : here ? bold(held ? colour(label(id)) : label(id)) : label(id)}`
    }),
    key({ name }) {
      if (name === 'space') held = !held
      if (name !== 'up' && name !== 'down') return
      const to = at + (name === 'up' ? -1 : 1)
      if (to < 0 || to >= order.length) return
      if (held) [order[at], order[to]] = [order[to]!, order[at]!]
      at = to
    },
    send: () => { held = false; return answer(send(order)) },
    show: value => { const given = read(value); if (given.length === order.length) order = given },
  }
}

function keypad(q: KeypadInput): AnswerArea {
  let text = ''
  return {
    help: `Type your answer${q.worked.pad === 'expressions' ? ', such as 3x+12, x^2 or (x+1)/2' : ''}`,
    lines: (colour, still) => [`${q.before ? `${maths(q.before)} ` : ''}${bold(colour(text || (still ? '' : ' ')))}${still ? '' : colour('▏')}${q.after ? ` ${maths(q.after)}` : ''}`],
    key({ name, sequence, ctrl }) {
      if (name === 'backspace') text = text.slice(0, -1)
      else if (!ctrl && /^[\w.+\-*/:^()]+$/.test(sequence)) text += sequence
    },
    send: () => text ? { type: 'act', call: { action: 'write', text } } : { type: 'act', call: { action: 'clear' } },
    show: value => { text = asTyped((value as KeypadState).entry) },
  }
}

function tiles(q: BuildFromTilesInput, start: TilesState): AnswerArea {
  let { spaces } = start
  let at = 0
  const free = () => q.tiles.map((_, i) => `t${i + 1}`).map(id => q.copies === 'any' || !spaces.includes(id))
  return {
    help: '← → Move   Space Place   Backspace Take Back',
    lines(colour, still) {
      const parts = q.line.split('?')
      const line = parts.map((part, i) => maths(part) + (i === parts.length - 1 ? '' : spaces[i] ? bold(colour(`[${maths(says(q, spaces[i]!)!)}]`)) : dim('[ ]'))).join('')
      if (still) return [line]
      const open = free()
      return [line, '', q.tiles.map((tile, i) => (i === at ? colour(`❯${bold(maths(tile))}`) : ` ${open[i] ? maths(tile) : dim('·')}`)).join('   ')]
    },
    key({ name }) {
      if (name === 'left') at = move(at, -1, q.tiles.length)
      if (name === 'right') at = move(at, 1, q.tiles.length)
      const next = spaces.indexOf(null)
      if (name === 'space' && next >= 0 && free()[at]) spaces = spaces.map((id, i) => (i === next ? `t${at + 1}` : id))
      const last = Math.max(...spaces.map((id, i) => (id === null ? -1 : i)))
      if (name === 'backspace' && last >= 0) spaces = spaces.map((id, i) => (i === last ? null : id))
    },
    send: () => answer({ spaces, tried: start.tried }),
    show: value => { spaces = (value as TilesState).spaces },
  }
}

function plot(q: PlotInput, start: Record<string, number>): AnswerArea {
  let values = start
  let at = 0
  const controls = [
    ...q.sliders.map(({ name, label, min, max, step }) => ({ name, label, min, max, step })),
    ...q.points.flatMap(p => (['x', 'y'] as const).filter(axis => p.drag === 'both' || p.drag === axis)
      .map(axis => ({ name: `${p.name}.${axis}`, label: `${p.label ?? p.name} ${axis === 'x' ? '↔' : '↕'}`, min: q[axis].min, max: q[axis].max, step: p.step }))),
  ]
  const named = Math.max(0, ...controls.map(control => width(control.label)))
  return {
    help: controls.length > 1 ? '← → Change   ↑ ↓ Which One' : '← → Change',
    lines: (colour, still) => [
      ...chart(q, values, [colour, ...CONFETTI]), '',
      ...controls.map(({ name, label, min, max }, i) => {
        const on = Math.round(((values[name]! - min) / (max - min)) * 24)
        const here = !still && i === at
        return `${here ? colour('❯') : ' '} ${pad(label, named)}  ${colour('━'.repeat(on))}${bold(colour('●'))}${dim('─'.repeat(24 - on))}  ${bold(String(values[name]))}`
      }),
    ],
    key({ name }) {
      if (!controls.length) return
      if (name === 'up') at = move(at, -1, controls.length)
      if (name === 'down') at = move(at, 1, controls.length)
      const { name: control, min, max, step } = controls[at]!
      const by = name === 'left' ? -step : name === 'right' ? step : 0
      if (by) values = { ...values, [control]: Math.min(max, Math.max(min, Number((values[control]! + by).toFixed(6)))) }
    },
    send: () => answer(values),
    show: value => { values = value as Record<string, number> },
  }
}

/** The answer area for a page, or null for a page that is only read. */
export function answerArea(kind: string, input: unknown, given: unknown, tried: readonly unknown[]): AnswerArea | null {
  const q = input as never
  switch (kind) {
    case 'choose-one': return chooseOne(q, tried)
    case 'choose-many': return chooseMany(q)
    case 'put-in-order': return arrange((input as PutInOrderInput).items, null, order => order, value => value as string[])
    case 'match-pairs': {
      const { pairs } = input as MatchPairsInput
      return arrange(pairs.map(pair => ({ id: pair.id, label: pair.right })), pairs.map(pair => rich(pair.left)),
        order => Object.fromEntries(pairs.map((pair, i) => [pair.id, order[i]])),
        value => pairs.flatMap(pair => (value as Record<string, string>)[pair.id] ?? []))
    }
    case 'keypad': return keypad(q)
    case 'build-from-tiles': return tiles(q, given as TilesState)
    case 'plot': return plot(q, given as Record<string, number>)
    default: return null
  }
}
