// Something to try out: controls the learner changes, results that follow from them, and a goal. The author writes the
// formulas and nothing else. Syntax tries every setting, so a page is only kept when the goal can be reached, and what
// a learner is told is worked out from the setting in front of them.
import { z } from 'zod'
import { advice } from '../problems.js'
import type { LessonType } from '../lesson-types.js'
import { inEnglish } from '../said.js'
import { circuitFor, type Net } from './circuit.js'
import { bestsIn, evaluate, missBy, namesIn, parseRule, RULE_WORDS, ruleType, shown, signFor, withBests, withNear, type Best, type Formula, type RuleType, type Value, type Values } from './formula.js'

export const changeAndSeeFixes = {
  'change-and-see-control': 'A switch needs only a name. A number needs min and max. A choice needs choices.',
  'change-and-see-start': 'Start the control on one of its own stops.',
  'change-and-see-stops': 'Use a bigger step.',
  'change-and-see-settings': 'Use bigger steps or fewer controls.',
  'change-and-see-name': 'Give every control and result its own name, not a word formulas use.',
  'change-and-see-unit': 'Use a short unit such as "kg" or "£", or leave it out.',
  'change-and-see-label': 'Give each its own "label", in the words the learner should read.',
  'change-and-see-formula': 'Write a formula of the names on this page.',
  'change-and-see-unused': 'Use the control in a formula, or take it out.',
  'change-and-see-no-value': 'Change min so this setting cannot happen, or use if(test, this, that).',
  'change-and-see-goal': 'Write the goal as a test of the results, such as bill = 60 and delivery.',
  'change-and-see-goal-met': 'Take every "start" out, and Syntax finds a place to start.',
  'change-and-see-goal-most': 'Ask for the most with most( ), or for the least with least( ).',
  'change-and-see-goal-end': 'Let one thing pull against another in the formulas.',
  'change-and-see-goal-unreachable': 'Change the goal, or the ranges and steps.',
  'change-and-see-play': 'Name a result that is a chance: a number from 0 to 1, or from 0 to 100 with "unit": "%".',
}
type Code = keyof typeof changeAndSeeFixes

/** The most settings a page may have. Every one is tried when a page is checked and when it is opened. */
export const MOST_SETTINGS = 20_000
const MOST_STOPS = 100

const NAME = /^[A-Za-z][A-Za-z0-9_]{0,23}$/
const Name = z.string().superRefine((name, ctx) => {
  if (NAME.test(name)) return
  const near = name.normalize('NFD').replace(/['’\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^[^A-Za-z]+/, '').slice(0, 24).replace(/_$/, '')
  ctx.addIssue({ code: 'custom', message: `"${name}" cannot be a name in a formula. A name is a letter, then letters, digits or _, at most 24.`,
    params: { code: 'change-and-see-name', fix: near ? `Use "name": "${near}" and "label": "${name}".` : changeAndSeeFixes['change-and-see-name'] } })
})
const Label = z.string().trim().min(1).max(40, 'A label is at most 40 characters.')
const Unit = z.string().trim().max(12, 'A unit is at most 12 characters.').superRefine((unit, ctx) => {
  if (/[=:(]/.test(unit)) ctx.addIssue({ code: 'custom', message: `"${unit}" is not a unit.`, params: { code: 'change-and-see-unit', fix: 'Use a short unit such as "kg" or "£", or leave it out. For yes or no, write a test by itself, such as heat > 200: it is drawn as a lamp.' } })
})
const Num = z.number().min(-1e9).max(1e9)
const Rule = z.string().trim().min(1, 'Write a formula.').max(240, 'A formula is at most 240 characters. Work part of it out in a result of its own.')

const Control = z.strictObject({
  name: Name.describe('Its name in formulas.'),
  label: Label.optional().describe('What the learner reads. Left out, it is the name.'),
  min: Num.optional().describe('Only for a number: its least.'),
  max: Num.optional().describe('Only for a number: its most.'),
  step: z.number().positive().max(1e9).optional().describe('Only for a number. Left out, 1.'),
  unit: Unit.optional().describe('Only for a number: "£", "%", "cm".'),
  choices: z.array(z.union([Label, Num])).min(2, 'Give at least 2 choices.').max(5, 'Give at most 5 choices.').optional().describe('Only for a choice: a few words or numbers.'),
  start: z.union([z.boolean(), Num, Label]).optional().describe('Where it starts. Best left out: Syntax starts it where there is something to do.'),
})
const Result = z.strictObject({
  name: Name.describe('Its name in the goal and in later formulas.'),
  label: Label.optional().describe('What the learner reads. Left out, it is the name.'),
  formula: Rule.describe("What it is, from the names above it: main and lamp, meal * (1 + tip / 100), if(heat >= 100, 'Steam', 'Water'). True or false is drawn as a lamp, a number with a bar, words as words."),
  unit: Unit.optional().describe('Only for a number.'),
})

const shape = z.strictObject({
  prompt: z.string().trim().min(1, 'The question cannot be empty.').max(400).describe('What to bring about, in the learner\'s words. It says everything the goal asks.'),
  controls: z.array(Control).min(1, 'Give at least one control.').max(5, 'Give at most 5 controls.')
    .describe('What the learner changes. With only a name it is a switch, true when on.'),
  results: z.array(Result).min(1, 'Give at least one result.').max(6, 'Give at most 6 results.').describe('What follows. Syntax works each one out as the learner changes things.'),
  circuit: z.boolean().optional().describe('True draws the wires, for a real electric circuit: every control a switch and every result a lamp, such as main and (left or right).'),
  cover: z.boolean().optional().describe('True hides the results until Check, so the learner works it out and cannot slide until the number fits. For every page after the first one like it.'),
  play: z.string().optional().describe('For luck: the name of a result that is a chance, 0 to 1 or 0 to 100 with the unit "%". A button tries it 20 times for real, and it comes out differently each time.'),
  goal: Rule.describe('A test that is true when the learner has done it: bill = 60 and delivery. Use =, !=, <, >, <=, >=, and, or, not. most(profit) or least(cost) asks for the best there is.'),
  why: z.string().max(400).optional().describe('Shown after: the idea behind it, without numbers. Syntax shows the setting.'),
})
export type ChangeAndSeeInput = z.infer<typeof shape>
export type ChangeAndSeeControl = ChangeAndSeeInput['controls'][number]
/** The learner's setting: true or false for a switch, a number, or the choice they made. */
export type Setting = Values

export const kindOfControl = (control: ChangeAndSeeControl): 'switch' | 'number' | 'choice' =>
  control.choices ? 'choice' : control.min !== undefined || control.max !== undefined ? 'number' : 'switch'

const clean = (value: number) => Math.round(value * 1e9) / 1e9

/** The next step up a person would choose: 1, 2 or 5, and their tens and tenths. */
const niceStep = (least: number) => clean([1, 2, 5, 10].map(part => part * 10 ** Math.floor(Math.log10(least))).find(one => one >= least - 1e-9)!)

/** Every value a control can have, in order. */
export function stopsOfControl(control: ChangeAndSeeControl): Value[] {
  const kind = kindOfControl(control)
  if (kind === 'switch') return [false, true]
  if (kind === 'choice') return control.choices!
  const { min = 0, max = min, step = 1 } = control
  const count = Math.min(MOST_STOPS, Math.floor((max - min) / step + 1e-6))
  return Array.from({ length: Math.max(0, count) + 1 }, (_, i) => clean(min + i * step))
}

/** What the learner reads. A name that ends in its own unit ("water_ml") is read without it. */
export function labelOf({ name, label, unit }: { name: string; label?: string; unit?: string }): string {
  if (label) return label
  const words = name.split('_').filter(Boolean)
  if (unit && words.length > 1 && words.at(-1)!.toLowerCase() === unit.toLowerCase()) words.pop()
  const said = words.join(' ')
  return said[0]!.toUpperCase() + said.slice(1)
}

interface Machine { results: { name: string; formula: Formula }[]; goal: Formula }
const machines = new WeakMap<ChangeAndSeeInput, Machine>()
/** The page's formulas, read once. Only for a page that passed the checker. */
function machineOf(input: ChangeAndSeeInput): Machine {
  let machine = machines.get(input)
  if (!machine) {
    machine = { results: input.results.map(({ name, formula }) => ({ name, formula: parseRule(formula) })), goal: parseRule(input.goal) }
    machines.set(input, machine)
  }
  return machine
}

function follow(machine: Machine, setting: Setting): Values {
  const values = { ...setting }
  for (const { name, formula } of machine.results) values[name] = evaluate(formula, values)
  return values
}
/** Every result for a setting, beside the setting itself. */
export const resultsAt = (input: ChangeAndSeeInput, setting: Setting): Values => follow(machineOf(input), setting)

/** The circuit to draw, when the page asks for one and its lamps make one. */
export const circuitOf = (input: ChangeAndSeeInput): Net | null =>
  input.circuit && input.controls.every(control => kindOfControl(control) === 'switch') ? circuitFor(machineOf(input).results, input.controls.map(control => control.name)) : null

/** How many tries one press of the button makes. */
export const TRIES = 20
/** The chance the learner can try out, from 0 to 1, or null when the page has none. */
export function chanceAt(input: ChangeAndSeeInput, setting: Setting): number | null {
  const result = input.results.find(({ name }) => name === input.play)
  if (!result) return null
  return Number(resultsAt(input, setting)[result.name]) / (result.unit === '%' ? 100 : 1)
}

const plainStart = (input: ChangeAndSeeInput): Setting =>
  Object.fromEntries(input.controls.map(control => [control.name, control.start ?? stopsOfControl(control)[0]!]))

interface Tried {
  /** The goal, with the number each most() and least() stands for. */
  goal: Formula
  /** Every setting that meets the goal. */
  right: Setting[]
  /** The setting that comes nearest to the goal, when none meets it. */
  nearest: Setting
  /** The lowest and highest each number can be. */
  span: Map<string, [number, number]>
  /** A setting where a result cannot be worked out. */
  broken?: { result: number; setting: Setting }
}

/** Every setting of the controls, one after another. */
function* settingsOf(input: ChangeAndSeeInput): Generator<Setting> {
  const stops = input.controls.map(stopsOfControl)
  const at = stops.map(() => 0)
  for (;;) {
    const setting: Setting = {}
    input.controls.forEach((control, i) => { setting[control.name] = stops[i]![at[i]!]! })
    yield setting
    let i = 0
    for (; i < at.length; i += 1) {
      at[i]! += 1
      if (at[i]! < stops[i]!.length) break
      at[i] = 0
    }
    if (i === at.length) return
  }
}

function tryAll(input: ChangeAndSeeInput, machine: Machine): Tried {
  const { goal } = machine
  const right: Setting[] = []
  const span: Tried['span'] = new Map()
  let nearest = plainStart(input)
  let least = Infinity
  for (const setting of settingsOf(input)) {
    const values = follow(machine, setting)
    for (let i = 0; i < machine.results.length; i += 1) {
      const { name } = machine.results[i]!
      const value = values[name]
      if (typeof value !== 'number') continue
      if (!Number.isFinite(value)) return { goal, right, nearest, span, broken: { result: i, setting } }
      const now = span.get(name)
      if (!now) span.set(name, [value, value])
      else {
        if (value < now[0]) now[0] = value
        if (value > now[1]) now[1] = value
      }
    }
    if (evaluate(goal, values) === true) right.push(setting)
    else if (!right.length) {
      const far = missBy(goal, values)
      if (far < least) {
        least = far
        nearest = setting
      }
    }
  }
  return bestOf({ goal, right, nearest, span }, machine)
}
/** Of the settings that meet the rest of the goal, those with the most or the least of what it asks for. */
function bestOf(tried: Tried, machine: Machine): Tried {
  if (!bestsIn(tried.goal).length || !tried.right.length) return tried
  const values = tried.right.map(setting => follow(machine, setting))
  const goal = withBests(tried.goal, (best, name) => values.reduce((most, one) => (best === 'most' ? Math.max(most, Number(one[name])) : Math.min(most, Number(one[name]))), best === 'most' ? -Infinity : Infinity))
  return { ...tried, goal, right: tried.right.filter((_, i) => evaluate(goal, values[i]!) === true) }
}
const tries = new WeakMap<ChangeAndSeeInput, Tried>()
function triedOf(input: ChangeAndSeeInput): Tried {
  let tried = tries.get(input)
  if (!tried) {
    const machine = machineOf(input)
    tried = tryAll(input, machine)
    // No setting may give the number to its last decimal: then what comes within a fiftieth of it is near enough.
    const loose = withNear(machine.goal)
    if (!tried.right.length && !tried.broken && aimsIn(loose).some(aim => aim?.near)) {
      const about = tryAll(input, { ...machine, goal: loose })
      if (about.right.length) tried = about
    }
    tries.set(input, tried)
  }
  return tried
}
/** The lowest and highest a number can be on this page, for the bar beside it. */
export const spanOf = (input: ChangeAndSeeInput, name: string): [number, number] | undefined => triedOf(input).span.get(name)

const starts = new WeakMap<ChangeAndSeeInput, Setting>()
/** Where the learner starts. When that would meet the goal already, the controls the author left free start as far from it as they can. */
export function startSetting(input: ChangeAndSeeInput): Setting {
  let start = starts.get(input)
  if (start) return start
  start = plainStart(input)
  const { goal } = triedOf(input)
  const missed = (setting: Setting) => missBy(goal, resultsAt(input, setting))
  if (!missed(start)) {
    const corners = input.controls.filter(control => control.start === undefined).reduce<Setting[]>((all, control) => {
      const last = stopsOfControl(control).at(-1)!
      return all.flatMap(one => [one, { ...one, [control.name]: last }])
    }, [start])
    start = corners.reduce((far, next) => (missed(next) > missed(far) ? next : far))
    // Every end meets it ("too slow or too fast"): then somewhere between them.
    if (!missed(start)) for (const setting of settingsOf(input)) {
      if (input.controls.some(control => control.start !== undefined && control.start !== setting[control.name]) || !missed(setting)) continue
      start = setting
      break
    }
  }
  starts.set(input, start)
  return start
}

/** The setting that meets the goal with the fewest changes from the start. Of several, the one in the middle: "about £100" is asked with room on both sides. */
export function answerTo(input: ChangeAndSeeInput): Setting {
  const start = startSetting(input)
  const changes = (setting: Setting) => input.controls.filter(({ name }) => setting[name] !== start[name]).length
  const { right } = triedOf(input)
  const least = Math.min(...right.map(changes))
  const near = right.filter(setting => changes(setting) === least)
  return near[Math.floor((near.length - 1) / 2)]!
}

// ---- In words -------------------------------------------------------------------------------------------------------

const BEFORE = new Set(['£', '$', '€', '¥', '₹', '₩', '₽'])

/** A value as the learner reads it, with its unit. */
export function sayValue(value: Value, unit?: string): string {
  if (typeof value === 'string') return value
  if (typeof value === 'boolean') return value ? 'on' : 'off'
  const now = shown(value)
  // Money has pence or none: £0.50, not £0.5.
  const pence = BEFORE.has(unit ?? '') && !Number.isInteger(now) && Math.abs(now) >= 0.01 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 12 }
  const number = now.toLocaleString('en-US', pence).replace('-', '−')
  if (!unit) return number
  if (BEFORE.has(unit)) return number.startsWith('−') ? `−${unit}${number.slice(1)}` : `${unit}${number}`
  return /^[%°]/.test(unit) ? `${number}${unit}` : `${number} ${unit}`
}
/** In a sentence a dollar sign would start a line of maths. */
const inSentence = (value: Value, unit?: string) => (unit === '$' ? `${sayValue(value)} dollars` : sayValue(value, unit))

/** What it came to, which may have been rounded: "about 28.57%". */
const asItIs = (value: Value, unit?: string) => (signFor(value) === '≈' ? 'about ' : '') + inSentence(value, unit)

export interface Aim {
  name: string
  /** What the goal asks of it. */
  op: '=' | '!=' | '<' | '<=' | '>' | '>='
  value: Value
  /** It asks for the highest or the lowest there is, and the number itself is for the learner to find. */
  best?: Best
  /** No setting gives the number exactly, so this far off still counts. */
  near?: number
}
const TURNED = { '=': '=', '!=': '!=', '<': '>', '<=': '>=', '>': '<', '>=': '<=' } as const

/** The goal, taken apart at each "and". A part that is not about one name and one value has no aim. */
function aimsIn(node: Formula): (Aim | null)[] {
  if (node.t === 'and') return [...aimsIn(node.a), ...aimsIn(node.b)]
  if (node.t === 'name') return [{ name: node.name, op: '=', value: true }]
  if (node.t === 'not' && node.a.t === 'name') return [{ name: node.a.name, op: '=', value: false }]
  if (node.t !== 'is') return [null]
  const fixed = (part: Formula) => namesIn(part).names.size === 0 || (part.t === 'name' && /^(?:true|false|pi|e)$/.test(part.name))
  if (node.a.t === 'name' && fixed(node.b)) return [{ name: node.a.name, op: node.op, value: evaluate(node.b, {}), best: node.best, near: node.near }]
  if (node.b.t === 'name' && fixed(node.a)) return [{ name: node.b.name, op: TURNED[node.op], value: evaluate(node.a, {}) }]
  return [null]
}
export const aimsOf = (input: ChangeAndSeeInput): (Aim | null)[] => aimsIn(triedOf(input).goal)

const named = (input: ChangeAndSeeInput, name: string) => [...input.controls, ...input.results].find(one => one.name === name)!
const ASKS = { '=': '', '!=': 'anything but ', '<': 'less than ', '<=': 'at most ', '>': 'more than ', '>=': 'at least ' } as const
const isLamp = (input: ChangeAndSeeInput, name: string) => input.results.some(one => one.name === name)

/** What a part of the goal asks, in a few words: "£60", "at least 5 m", "lit". */
export function sayAim(input: ChangeAndSeeInput, { name, op, value, best, near }: Aim, say = sayValue): string {
  if (best) return `the ${best} it can be`
  if (near) return `about ${say(value, named(input, name).unit)}`
  if (typeof value === 'boolean') {
    const on = value === (op === '=')
    return isLamp(input, name) ? (on ? 'lit' : 'dark') : on ? 'on' : 'off'
  }
  return ASKS[op] + say(value, named(input, name).unit)
}

/** Whether a value is what this part of the goal asks. */
export function meets({ op, value, near }: Aim, now: Value): boolean {
  const literal = (one: Value): Formula => (typeof one === 'string' ? { t: 'text', v: one } : { t: 'num', v: Number(one) })
  return evaluate({ t: 'is', op, near, a: literal(now), b: literal(value) }, {}) === true
}

/** The goal's parts, taken apart at each "and". */
const partsOf = (node: Formula): Formula[] => (node.t === 'and' ? [...partsOf(node.a), ...partsOf(node.b)] : [node])

/** What is still wrong with a setting: worked out, so it is always true. */
function whatIsWrong(input: ChangeAndSeeInput, setting: Setting): string {
  const values = resultsAt(input, setting)
  const label = (name: string) => labelOf(named(input, name))
  const now = (name: string) => {
    const value = values[name]!
    return typeof value === 'boolean' ? sayAim(input, { name, op: '=', value }) : asItIs(value, named(input, name).unit)
  }
  const wrong = partsOf(triedOf(input).goal).filter(part => evaluate(part, values) !== true).map(part => {
    const [aim] = aimsIn(part)
    if (aim) return `${label(aim.name)} should be ${sayAim(input, aim, inSentence)}, and it is ${now(aim.name)}.`
    const names = [...namesIn(part).names].filter(name => Object.hasOwn(values, name))
    // One thing measured against another: "B should be 18 W while A is 9 W".
    if (part.t === 'is') {
      const [name, op, other] = part.a.t === 'name' && Object.hasOwn(values, part.a.name) ? [part.a.name, part.op, part.b] : part.b.t === 'name' && Object.hasOwn(values, part.b.name) ? [part.b.name, TURNED[part.op], part.a] : []
      const against = names.filter(one => one !== name)
      const value = other && evaluate(other, values)
      if (name && op && typeof value === 'number' && Number.isFinite(value) && against.length && !namesIn(other!).names.has(name)) {
        return `While ${against.map(one => `${label(one)} is ${now(one)}`).join(' and ')}, ${label(name)} should be ${sayAim(input, { name, op, value }, asItIs)}, and it is ${now(name)}.`
      }
    }
    return `Now ${names.map(name => `${label(name)} is ${now(name)}`).join(' and ')}.`
  })
  return wrong.slice(0, 2).join(' ')
}

/** What a circuit asks of one lamp that is not as it should be. It names no switch: finding it is the page. */
function whatToTrace(input: ChangeAndSeeInput, setting: Setting, goal: Formula): string[] {
  if (!circuitOf(input)) return []
  const values = resultsAt(input, setting)
  const aim = partsOf(goal).filter(part => evaluate(part, values) !== true).flatMap(part => aimsIn(part)).find(one => typeof one?.value === 'boolean')
  return aim ? [`Trace the loop through ${labelOf(named(input, aim.name))}. It needs ${aim.value ? 'to be closed all the way round' : 'a gap somewhere'}.`] : []
}

/** One true thing about what has to change, found by looking at every setting that works. */
function whatToChange(input: ChangeAndSeeInput, setting: Setting): string[] {
  const { right, goal } = triedOf(input)
  if (evaluate(goal, resultsAt(input, setting)) === true) return ['This setting already does it. Press Check.']
  const trace = whatToTrace(input, setting, goal)
  for (const control of input.controls) {
    const now = setting[control.name]!
    if (right.some(one => one[control.name] === now)) continue
    const label = labelOf(control)
    if (typeof now === 'number' && !control.choices) {
      if (right.every(one => Number(one[control.name]) > now)) return [`${label} has to go up.`]
      if (right.every(one => Number(one[control.name]) < now)) return [`${label} has to come down.`]
    }
    if (typeof now === 'boolean') return [...trace, `Look at ${label} again.`]
    return [`${label} cannot stay at ${inSentence(now, control.unit)}.`]
  }
  const least = Math.min(...right.map(one => input.controls.filter(({ name }) => one[name] !== setting[name]).length))
  return [...trace, least === 1 ? 'Changing one thing is enough now.' : `${least} things still have to change together.`]
}

function saySetting(input: ChangeAndSeeInput, setting: Setting): string {
  return input.controls.map(control => `${labelOf(control)} ${inSentence(setting[control.name]!, control.unit)}`).join(', ')
}

// ---- The checker ----------------------------------------------------------------------------------------------------

const nearestTo = (input: ChangeAndSeeInput, { name, value }: Aim, among: Setting[]) => {
  const far = (setting: Setting) => Math.abs(Number(resultsAt(input, setting)[name]) - Number(value))
  return among.reduce((best, next) => (far(next) < far(best) ? next : best))
}

/** A question that sends the learner off to look, and leaves out what to bring about. */
const LOOKS = /\b(?:watch|see (?:what|how)|what happens|try (?:different|out)|notice|observe|explore)\b/i
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const plainNumbers = (text: string) => new Set([...(text.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(?:\.\d+)?/g) ?? []).map(Number), ...NUMBER_WORDS.flatMap((word, n) => (new RegExp(`\\b${word}\\b`, 'i').test(text) ? [n] : []))])
const SUPERLATIVE = /\b(most|highest|greatest|largest|biggest|maximum|maximi[sz]e|longest|fastest|best|least|lowest|smallest|minimum|minimi[sz]e|cheapest|shortest|slowest)\b/i

export const changeAndSeeInput = shape.superRefine((input, ctx) => {
  const say = (code: Code, path: (string | number)[], message: string, fix?: string) =>
    ctx.addIssue({ code: 'custom', path, message, params: fix ? { code, fix } : advice(changeAndSeeFixes, code) })
  let sound = true
  const fault = (...args: Parameters<typeof say>) => {
    sound = false
    say(...args)
  }

  const types = new Map<string, RuleType>()
  const claim = (name: string, path: (string | number)[]) => {
    if (RULE_WORDS.has(name.toLowerCase())) fault('change-and-see-name', path, `"${name}" is a word formulas already use.`, `Choose another name, such as "${name}_1".`)
    else if (types.has(name)) fault('change-and-see-name', path, `Two things are called "${name}".`)
  }

  if ([...input.controls, ...input.results].some(({ name }) => !NAME.test(name))) return
  input.controls.forEach((control, i) => {
    const at = (field: string) => ['controls', i, field]
    claim(control.name, at('name'))
    const kind = kindOfControl(control)
    const { choices, min, max, step = 1 } = control
    if (kind === 'choice') {
      const sorts = new Set(choices!.map(choice => typeof choice))
      if (min !== undefined || max !== undefined || control.step !== undefined) fault('change-and-see-control', at('choices'), 'This control has both choices and a range.', 'Keep "choices", or keep "min" and "max". Not both.')
      if (sorts.size > 1) fault('change-and-see-control', at('choices'), 'Some choices are words and some are numbers.', 'Make them all words or all numbers.')
      if (new Set(choices).size !== choices!.length) fault('change-and-see-control', at('choices'), 'Two choices are the same.', 'Make each choice different.')
      types.set(control.name, typeof choices![0] === 'number' ? 'number' : (choices as string[]))
    } else if (kind === 'number') {
      types.set(control.name, 'number')
      if (min === undefined || max === undefined) fault('change-and-see-control', at(min === undefined ? 'min' : 'max'), `"${control.name}" has ${min === undefined ? 'max' : 'min'} and no ${min === undefined ? 'min' : 'max'}.`, 'Give both "min" and "max".')
      else if (max <= min) fault('change-and-see-control', at('max'), '"max" must be more than "min".', `Give a "max" above ${min}. Something that stays at ${min} is no control: write ${min} in the formula.`)
      else if ((max - min) / step > MOST_STOPS + 1e-6) {
        fault('change-and-see-stops', at('step'), `"${control.name}" has more than ${MOST_STOPS} stops.`, `Use "step": ${niceStep((max - min) / MOST_STOPS)}.`)
      } else if (step > max - min) fault('change-and-see-stops', at('step'), `One step of ${step} is past the end of the range.`, `Use a step of ${clean(max - min)} or less.`)
    } else {
      types.set(control.name, 'test')
      if (control.step !== undefined || control.unit) fault('change-and-see-control', at(control.step !== undefined ? 'step' : 'unit'), `"${control.name}" has no range, so it is a switch, and a switch has no ${control.step !== undefined ? 'step' : 'unit'}.`, 'Give "min" and "max" to make it a number.')
    }
    if (!sound || control.start === undefined) return
    const stops = stopsOfControl(control)
    if (stops.includes(control.start)) return
    const near = typeof control.start === 'number' && kind === 'number' ? [...stops as number[]].sort((a, b) => Math.abs(a - (control.start as number)) - Math.abs(b - (control.start as number))).slice(0, 2).sort((a, b) => a - b) : stops.slice(0, 5)
    fault('change-and-see-start', at('start'), `"${control.name}" cannot start at ${JSON.stringify(control.start)}: that is not one of its stops.`, `Use "start": ${near.map(one => JSON.stringify(one)).join(' or ')}.`)
  })

  const read = (text: string, code: Code, path: (string | number)[]): { node: Formula; type: RuleType } | null => {
    try {
      const node = parseRule(text)
      return { node, type: ruleType(node, types) }
    } catch (error) {
      fault(code, path, `This formula cannot be read. ${(error as Error).message}`)
      return null
    }
  }
  const used = new Set<string>()
  input.results.forEach((result, i) => {
    claim(result.name, ['results', i, 'name'])
    const rule = read(result.formula, 'change-and-see-formula', ['results', i, 'formula'])
    if (!rule) {
      // The formulas after it are still read, so one answer names every fault.
      types.set(result.name, 'number')
      return
    }
    const { names, calls } = namesIn(rule.node)
    names.forEach(name => used.add(name))
    if (calls.has('most') || calls.has('least')) fault('change-and-see-formula', ['results', i, 'formula'], 'most( ) and least( ) can only stand in the goal.', 'Give the number itself here, and ask for the most of it in the goal.')
    if (result.unit && rule.type !== 'number') fault('change-and-see-formula', ['results', i, 'unit'], `"${result.name}" is not a number, so it has no unit.`, 'Take "unit" out.')
    types.set(result.name, rule.type)
  })
  const allRead = input.results.every(result => types.has(result.name)) && sound
  const goal = allRead ? read(input.goal, 'change-and-see-goal', ['goal']) : null
  if (goal) {
    const { names } = namesIn(goal.node)
    names.forEach(name => used.add(name))
    if (goal.type !== 'test') fault('change-and-see-goal', ['goal'], 'The goal is not a test: it gives a value and never says when the learner is done.', `Compare it with something, such as ${input.results[0]!.name} = 60.`)
    else if (!input.results.some(result => names.has(result.name))) fault('change-and-see-goal', ['goal'], 'The goal only asks for the controls, so there is nothing to work out.', `Ask for a result: ${input.results.map(result => result.name).join(', ')}.`)
    const given = aimsIn(goal.node).find(aim => aim?.op === '=' && typeof aim.value !== 'boolean' && input.controls.some(control => control.name === aim.name))
    if (given) fault('change-and-see-goal', ['goal'], `The goal sets "${given.name}" itself, so the learner is told the answer.`, `Take "${given.name} = ${given.value}" out, and ask for what should follow from it.`)
    input.controls.forEach((control, i) => {
      if (!used.has(control.name)) fault('change-and-see-unused', ['controls', i], `Nothing follows from "${control.name}": no formula uses it.`)
    })
  }
  if (!sound) return
  const all = [...input.controls, ...input.results]
  const twin = all.findIndex((one, i) => all.some((other, j) => j < i && labelOf(other) === labelOf(one)))
  if (twin >= 0) say('change-and-see-label', twin < input.controls.length ? ['controls', twin, 'label'] : ['results', twin - input.controls.length, 'label'], `The learner would read "${labelOf(all[twin]!)}" twice.`)
  const bests = bestsIn(goal!.node)
  if (bests.length && aimsIn(withBests(goal!.node, () => 0)).filter(aim => aim?.best).length < bests.length) {
    say('change-and-see-goal', ['goal'], 'most( ) or least( ) is inside an "or" or a "not".', 'Let it stand alone, or join it with "and".')
    return
  }

  const settings = input.controls.reduce((product, control) => product * stopsOfControl(control).length, 1)
  if (settings > MOST_SETTINGS) {
    const most = input.controls.reduce((a, b) => (kindOfControl(b) === 'number' && (kindOfControl(a) !== 'number' || stopsOfControl(b).length > stopsOfControl(a).length) ? b : a))
    const room = Math.floor(MOST_SETTINGS / (settings / stopsOfControl(most).length))
    say('change-and-see-settings', ['controls'], `The controls make ${settings.toLocaleString('en-US')} settings, and ${MOST_SETTINGS.toLocaleString('en-US')} is the most Syntax will try.`,
      room * 3 > stopsOfControl(most).length ? `Give "${most.name}" a "step" of ${niceStep((most.max! - most.min!) / (room - 1))}.`
        : `Take a control out, such as "${most.name}", and write its number in the formula. Or use bigger steps.`)
    return
  }
  const { right, nearest, broken, goal: aim } = triedOf(input)
  if (broken) {
    const { name } = input.results[broken.result]!
    say('change-and-see-no-value', ['results', broken.result, 'formula'], `"${name}" cannot be worked out when ${saySetting(input, broken.setting)}. Is something divided by 0?`)
    return
  }
  if (input.play !== undefined) {
    const played = input.results.findIndex(({ name }) => name === input.play)
    const [low, high] = spanOf(input, input.play) ?? [0, Infinity]
    if (played < 0) say('change-and-see-play', ['play'], `"${input.play}" is not a result on this page.`, `Use the name of the result that is a chance: ${input.results.map(({ name }) => name).join(', ')}.`)
    else if (low < -1e-9 || high > (input.results[played]!.unit === '%' ? 100 : 1) + 1e-9) {
      say('change-and-see-play', ['play'], Number.isFinite(high) ? `"${input.play}" goes from ${shown(low)} to ${shown(high)}${input.results[played]!.unit === '%' ? '%' : ''}, so it is not a chance.` : `"${input.play}" is not a number, so it is not a chance.`,
        low >= 0 && high <= 100 ? 'If it is a percentage, give that result "unit": "%".' : undefined)
    }
  }
  if (!right.length) {
    const values = resultsAt(input, nearest)
    const names = [...namesIn(goal!.node).names].filter(name => name in values)
    say('change-and-see-goal-unreachable', ['goal'], `No setting makes this goal true. All ${settings.toLocaleString('en-US')} were tried.`,
      `The nearest is ${saySetting(input, nearest)}, where ${names.map(name => `${name} is ${typeof values[name] === 'boolean' ? values[name] : typeof values[name] === 'number' ? shown(values[name]) : `'${values[name]}'`}`).join(' and ')}. Ask for that, or change the ranges, the steps or the formula.`)
    return
  }
  const start = resultsAt(input, startSetting(input))
  if (evaluate(aim, start) === true) {
    say('change-and-see-goal-met', ['goal'], right.length === settings ? 'Every setting meets this goal, so nothing the learner does matters.' : 'The goal is already met at the start, so the learner has nothing to do.',
      right.length === settings ? 'Ask for something only some settings give.' : undefined)
    return
  }
  const numbers = input.controls.filter(control => kindOfControl(control) === 'number')
  // With several sliders, which end each goes to is a choice. With one, or when more is always better, it is none.
  if ((bests.length ? numbers.length : numbers.length === 1 && input.controls.length === 1) && right.every(one => numbers.every(control => { const stops = stopsOfControl(control); return one[control.name] === stops[0] || one[control.name] === stops.at(-1) }))) {
    const [best] = bests
    const near = Number(resultsAt(input, Object.fromEntries(input.controls.map(control => { const stops = stopsOfControl(control); return [control.name, stops[Math.floor(stops.length / 2)]!] })))[best?.name ?? ''])
    const round = Number(near.toPrecision(2))
    say('change-and-see-goal-end', ['goal'], `${best ? `"${best.name}" is at its ${best.best}` : 'The goal is only met'} with every slider at an end (${saySetting(input, right[0]!)}), so there is nothing to weigh up.`,
      best ? `If one thing really follows from another, make it a result and not a control, such as customers = 100 - price / 2. Or ask for a value in between, such as ${best.name} = ${Math.abs(round - near) <= Math.abs(near) / 100 ? round : shown(near)}.`
        : 'Widen the ranges, so the answer lies inside them.')
    return
  }
  if (/\bexact(?:ly)?\b/i.test(input.prompt) && aimsIn(aim).some(one => one?.near)) {
    const one = aimsIn(aim).find(each => each?.near)!
    say('change-and-see-goal-unreachable', ['prompt'], `No setting gives ${one.name} = ${one.value} exactly. The nearest is ${shown(Number(resultsAt(input, nearestTo(input, one, right))[one.name]))}, and that counts.`, 'Say "about" in the question, and not "exactly".')
  }
  if (bests.length) return
  const wants = SUPERLATIVE.exec(input.prompt.replace(/\bat (?:most|least)\b/gi, ''))?.[1]?.toLowerCase()
  const loose = aimsIn(aim).find(one => one && typeof one.value === 'number' && /[<>]/.test(one.op) && !input.prompt.replaceAll(',', '').includes(String(one.value)))
  if (wants && loose) {
    const ask = `${/[>]/.test(loose.op) ? 'most' : 'least'}(${loose.name})`
    say('change-and-see-goal-most', ['goal'], `The question asks for the ${wants}, and this goal is met by ${right.length} settings.`, `Use "goal": "${ask}": Syntax finds the ${ask.split('(')[0]}. Or put the number ${loose.value} in the question.`)
  }
})

/** Whether the goal is a number the learner can reach by sliding until it shows. */
export function slidesTo(sent: unknown): boolean {
  const parsed = changeAndSeeInput.safeParse(sent)
  return parsed.success && aimsOf(parsed.data).some(aim => aim && !aim.best && typeof aim.value === 'number' && isLamp(parsed.data, aim.name))
}

/** The numbers a range cannot pass: a share, a week, a year, a clock, a turn. */
const WHOLE = new Set([1, 7, 12, 24, 30, 31, 60, 100, 360, 365])
/** A slider whose one answer is its very end, with two more steps past it. The end was only where the author stopped
 *  counting, unless the page speaks of it. */
export function widened(sent: unknown, above = ''): unknown {
  // Only the shape: the check that follows is the one this puts right.
  const parsed = shape.safeParse(sent)
  if (!parsed.success || parsed.data.controls.length !== 1) return sent
  const [control] = parsed.data.controls
  if (!control || kindOfControl(control) !== 'number' || control.unit === '%' || WHOLE.has(control.max!)) return sent
  if (plainNumbers(`${parsed.data.prompt} ${above}`).has(control.max!)) return sent
  try {
    const { right, goal } = triedOf(parsed.data)
    if (bestsIn(goal).length || !right.length || !right.every(one => one[control.name] === stopsOfControl(control).at(-1))) return sent
    const more = { ...(sent as ChangeAndSeeInput), controls: [{ ...(sent as ChangeAndSeeInput).controls[0]!, max: control.max! + 2 * (control.step ?? 1) }] }
    return changeAndSeeInput.safeParse(more).success ? more : sent
  } catch { return sent }
}

const aimSaid = (aim: { name: string; op: string; value: unknown }) =>
  typeof aim.value === 'boolean' ? (aim.value ? aim.name : `not ${aim.name}`) : `${aim.name} ${aim.op} ${typeof aim.value === 'number' ? shown(aim.value) : JSON.stringify(aim.value)}`

/** A small AI often writes the control as the goal. Keep any result it already asked for, or ask for what follows from that setting. */
export function resultGoal(sent: unknown): unknown {
  const parsed = shape.safeParse(sent)
  if (!parsed.success || !parsed.data.results.length) return sent
  const input = parsed.data as ChangeAndSeeInput
  try {
    const rule = parseRule(input.goal)
    const controls = new Set(input.controls.map(control => control.name))
    const results = new Set(input.results.map(result => result.name))
    const aims = aimsIn(rule)
    if (!aims.length || aims.some(aim => !aim || aim.best)) return sent
    const told = aims.filter(aim => controls.has(aim!.name) && aim!.op === '=' && typeof aim!.value !== 'boolean')
    if (!told.length) return sent
    const kept = aims.filter(aim => results.has(aim!.name) && aim!.op === '=')
    if (kept.length) {
      const next = { ...(sent as object), goal: kept.map(aim => aimSaid(aim!)).join(' and ') }
      return changeAndSeeInput.safeParse(next).success ? next : sent
    }
    if (aims.some(aim => aim!.op !== '=' || !controls.has(aim!.name) || typeof aim!.value === 'boolean')) return sent
    const matching = [...settingsOf(input)].filter(setting => told.every(aim => setting[aim!.name] === aim!.value))
    if (!matching.length) return sent
    const parts = input.results.map(result => {
      const values = new Set(matching.map(setting => resultsAt(input, setting)[result.name]))
      if (values.size !== 1) return null
      const value = [...values][0]
      if (typeof value !== 'number' && typeof value !== 'boolean') return null
      return typeof value === 'boolean' ? (value ? result.name : `not ${result.name}`) : `${result.name} = ${shown(value)}`
    })
    if (parts.some(part => !part)) return sent
    const next = { ...(sent as object), goal: parts.join(' and ') }
    return changeAndSeeInput.safeParse(next).success ? next : sent
  } catch { return sent }
}

/** The goal in the question's own words, where the author forgot to say it: Stop when "Current" shows 2 A. */
export function goalSaid(sent: unknown): unknown {
  if (!poorToTry(sent).some(({ code }) => code === 'goal-unsaid')) return sent
  const input = changeAndSeeInput.parse(sent)
  if (!inEnglish(input.prompt)) return sent
  const aims = aimsOf(input)
  if (aims.length > 2 || aims.some(aim => !aim || aim.best || !isLamp(input, aim.name))) return sent
  const asked = aims.map(aim => `"${labelOf(named(input, aim!.name))}" ${typeof aim!.value === 'boolean' ? 'is' : 'shows'} ${sayAim(input, aim!)}`).join(' and ')
  const prompt = `${input.prompt.replace(/([^.!?])$/, '$1.')} Stop when ${asked}.`
  return prompt.length > 400 ? sent : { ...(sent as object), prompt }
}

/** What makes a page that works a poor one to learn from. Only a new lesson is held to it. */
export function poorToTry(sent: unknown): { code: 'nothing-to-find' | 'goal-unsaid' | 'not-drawn' | 'yes-or-no' | 'told-not-held'; message: string }[] {
  const parsed = changeAndSeeInput.safeParse(sent)
  if (!parsed.success) return []
  const input = parsed.data
  const found: ReturnType<typeof poorToTry> = []
  if (input.controls.reduce((product, control) => product * stopsOfControl(control).length, 1) < 3) found.push({ code: 'nothing-to-find', message: 'One switch is all there is to change, so there is nothing to find.' })
  if (input.circuit && !circuitOf(input) && Object.values(resultsAt(input, startSetting(input))).every(value => typeof value !== 'number')) found.push({ code: 'not-drawn', message: 'Syntax cannot draw this circuit.' })
  // 1 for yes and 0 for no is a mark for the learner, not something that happens.
  const values = input.results.map(({ name }) => new Set([...settingsOf(input)].map(setting => resultsAt(input, setting)[name])))
  if (values.every(seen => seen.size === 2 && seen.has(0) && [...seen].every(value => typeof value === 'number'))) found.push({ code: 'yes-or-no', message: `"${input.results[0]!.name}" is only ever ${[...values[0]!].join(' or ')}, which is a yes or a no and nothing to watch.` })
  // "Make 70 wins by setting games to 100", with a goal of 70 wins: 140 games would pass, and be shown as right.
  const loose = input.controls.find(({ name, label }) => [name, label].some(word => word && new RegExp(`\\b${word.replace(/[^\p{L}\p{N} ]/gu, '.')}\\b (?:to|at|is|=|of) \\d`, 'iu').test(input.prompt)))
  if (loose) found.push({ code: 'told-not-held', message: `The question says what "${labelOf(loose)}" is, and the learner can still change it and be right another way.` })
  const said = plainNumbers(input.prompt)
  const tested = aimsOf(input).filter(aim => typeof aim?.value === 'number' && !aim.best)
  if ((LOOKS.test(input.prompt) && !/ Stop when "/.test(input.prompt)) || (tested.length && !tested.some(aim => said.has(Number(aim!.value))))) found.push({ code: 'goal-unsaid', message: `The learner is done when ${input.goal}, and the question never says so.` })
  return found
}

export const changeAndSeeType: LessonType<ChangeAndSeeInput, Setting> = {
  kind: 'change-and-see',
  name: 'Change and See',
  purpose: 'The learner changes switches, numbers or choices, sees what follows at once, and brings about a goal.',
  task: 'Make it happen',
  warnWithoutWhy: true,
  input: changeAndSeeInput,
  question: {
    first: 'Change Something First',
    answer: z.record(z.string(), z.union([z.boolean(), z.number(), z.string()])),
    begin: startSetting,
    valid: (q, a) => Object.keys(a).length === q.controls.length && q.controls.every(control => Object.hasOwn(a, control.name) && stopsOfControl(control).includes(a[control.name]!)),
    canCheck(q, a) {
      const start = startSetting(q)
      return q.controls.some(({ name }) => a[name] !== start[name])
    },
    judge: (q, a) => evaluate(triedOf(q).goal, resultsAt(q, a)) === true ? { outcome: 'right' } : { outcome: 'wrong', note: whatIsWrong(q, a) },
    hints: whatToChange,
    reveal: answerTo,
    rightWords(q) {
      // With more than one way to do it, the learner's own may differ from ours.
      return triedOf(q).right.length === 1 ? saySetting(q, answerTo(q)) : `One way: ${saySetting(q, answerTo(q))}`
    },
    why: q => q.why ?? '',
    everyNote(q) {
      const start = startSetting(q)
      const near = q.controls.flatMap(control => {
        const stops = stopsOfControl(control)
        return [stops[0]!, stops[stops.length >> 1]!, stops.at(-1)!].map(stop => ({ ...start, [control.name]: stop }))
      })
      return [start, ...near].flatMap(setting => [whatIsWrong(q, setting), ...whatToChange(q, setting)])
    },
  },
  example: {
    prompt: 'Have the meal delivered for exactly £60.',
    controls: [
      { name: 'meal', min: 30, max: 50, step: 10, unit: '£' },
      { name: 'tip', min: 0, max: 30, step: 5, unit: '%' },
      { name: 'delivery' },
    ],
    results: [{ name: 'bill', formula: 'meal * (1 + tip / 100) + if(delivery, 5, 0)', unit: '£' }],
    goal: 'bill = 60 and delivery',
    why: 'The £5 comes after the tip, so the meal and its tip make £55.',
  },
  advice: [
    'Use it when the learner should find out how something behaves: circuits, prices, chances, doses, forces, mixtures.',
    'A control with only a name is a switch: {"name": "main"}. A choice is {"name": "gas", "choices": ["Oxygen", "Neon"]}, tested as gas = \'Oxygen\'.',
    'For a real circuit add "circuit": true and Syntax draws its wires: {"name": "kitchen", "formula": "main and (left or right)"}. "and" is one after the other, "or" is side by side.',
    '"cover": true hides the results until Check. The first page lets them watch; the next ones are covered, so they work it out.',
    'For chance, name the result that is one: "play": "win". A button then tries it 20 times, so the learner sees luck come out differently each time.',
    'A formula uses the names on the page, + - * / ^, =, !=, <, >, and, or, not, if(test, this, that), and min, max, sqrt, abs, round, floor.',
    'Never write the answer or where it starts. Syntax tries every setting, finds both and says what is still wrong.',
    'For the best there is, the goal is most(profit) or least(cost). What follows from a control is a result, never another control: customers = 100 - price / 2.',
    'The prompt asks for what the goal tests, with the same numbers. "Why" gives the idea and no numbers: Syntax shows the setting.',
    'Pick a goal that takes thought: two results at once, or a control that helps one and spoils the other.',
  ],
}
