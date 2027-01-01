// A road map, a rover and a small program with holes. On Check the rover does what the program says. The author sends the
// roads, the start, the goals and the right program; the tiles, the drive and the reply are worked out from them.
import { z } from 'zod'
import { advice } from '../problems.js'
import type { LessonType } from '../lesson-types.js'
import { actOnSpaces, offersForSpaces, type Spaces } from '../parts/core/spaces.js'

export const driveRoverFixes = {
  'rover-road-bent': 'Give two places in one row or one column, or add the corner between them.',
  'rover-off-road': 'Use a place that one of the roads goes through.',
  'rover-closed-nowhere': 'Name the two ends of one road that is there: next to each other, in "roads".',
  'rover-no-way': 'Open a road, or add one, so that every goal can be reached.',
  'rover-program-unread': 'Use only forward(), left(), right(), while, if, elif and else, with 4 spaces for each step in.',
  'rover-holes-differ': 'Give one answer for each ___, in order.',
  'rover-hole-misplaced': 'Put ___ in place of a whole command, or of the condition between "while" or "if" and the colon.',
  'rover-program-misses': 'Follow your program one step at a time, and change a line or a goal.',
  'rover-any-answer': 'Change the map, or take out a line that need not be there.',
}

export type Place = readonly [x: number, y: number]
export const FACES = ['north', 'east', 'south', 'west'] as const
type Face = (typeof FACES)[number]
const STEP: readonly Place[] = [[0, 1], [1, 0], [0, -1], [-1, 0]]
export const COMMANDS = ['forward()', 'left()', 'right()'] as const
type Command = (typeof COMMANDS)[number]
const TESTS = ['at_goal()', 'road_ahead()', 'road_left()', 'road_right()'] as const
type Test = (typeof TESTS)[number]

const Spot = z.tuple([z.number().int().min(0).max(8), z.number().int().min(0).max(6)])
const driveRoverShape = z.object({
  prompt: z.string().min(1, 'The question cannot be empty.').max(300),
  roads: z.array(z.array(Spot).min(2)).min(1).max(20).describe('Each road by the places it goes through, [x, y], x to the east and y to the north: [[0, 0], [3, 0], [3, 2]].'),
  closed: z.array(z.tuple([Spot, Spot])).max(8).optional().describe('Roads nobody can drive, each by its two ends.'),
  start: z.object({ at: Spot, faces: z.enum(FACES) }).strict(),
  goals: z.array(Spot).min(1).max(4),
  code: z.string().min(1).max(500).describe('The right program in Python, with ___ for each hole. A hole is a whole command, or the condition of a while or an if.'),
  answers: z.array(z.string().trim().min(1)).min(1).max(6).describe('What belongs in each hole, in order.'),
  why: z.string().max(400).optional(),
}).strict()
export type DriveRoverInput = z.infer<typeof driveRoverShape>

// ---- The map ---------------------------------------------------------------------------------

export const keyOf = ([x, y]: Place) => `${x},${y}`
const roadKey = (a: Place, b: Place) => [keyOf(a), keyOf(b)].sort().join(' ')
const on = ([x, y]: Place, faces: number): Place => [x + STEP[faces]![0], y + STEP[faces]![1]]

export interface RoadMap { places: Place[]; roads: [Place, Place][]; has(a: Place, b: Place): boolean; shut(a: Place, b: Place): boolean; /** What is seen there: a place on a straight road has no mark. */ looks(at: Place): 'corner' | 'end' | 'along' }
export function roadMapOf(q: Pick<DriveRoverInput, 'roads' | 'closed'>): RoadMap {
  const places = new Map<string, Place>()
  const roads = new Map<string, [Place, Place]>()
  for (const road of q.roads) road.slice(1).forEach((to, i) => {
    let at: Place = road[i]!
    places.set(keyOf(at), at)
    const [dx, dy] = [Math.sign(to[0] - at[0]), Math.sign(to[1] - at[1])]
    if (dx && dy) return
    while (keyOf(at) !== keyOf(to)) {
      const next: Place = [at[0] + dx, at[1] + dy]
      roads.set(roadKey(at, next), [at, next])
      places.set(keyOf(next), next)
      at = next
    }
  })
  const shut = new Set((q.closed ?? []).map(([a, b]) => roadKey(a, b)))
  const has = (a: Place, b: Place) => roads.has(roadKey(a, b))
  const looks = (at: Place) => {
    const ways = [0, 1, 2, 3].filter(faces => has(at, on(at, faces)))
    return ways.length === 1 ? 'end' as const : ways.length === 2 && ways[1]! - ways[0]! === 2 ? 'along' as const : 'corner' as const
  }
  return { places: [...places.values()], roads: [...roads.values()], has, shut: (a, b) => shut.has(roadKey(a, b)), looks }
}

// ---- The program -----------------------------------------------------------------------------

interface Condition { any: { not: boolean; test: Test }[][] }
type Line =
  | { line: number; does: Command }
  | { line: number; loop: Condition; inside: Line[] }
  | { line: number; ways: { line: number; when: Condition | null; inside: Line[] }[] }

function conditionOf(text: string): Condition | null {
  const any = text.split(/\s+or\s+/).map(all => all.split(/\s+and\s+/).map(one => {
    const [, not, test] = /^(not\s+)?(.+)$/.exec(one.trim()) ?? []
    return TESTS.includes(test as Test) ? { not: !!not, test: test as Test } : null
  }))
  return any.flat().includes(null) ? null : { any: any as Condition['any'] }
}

/** The program as steps inside steps, or the first line that is not understood. */
export function readProgram(code: string): { lines: Line[] } | { bad: number; why: string } {
  const rows = code.split('\n').map((text, i) => ({ line: i + 1, text: text.trim(), deep: /^ */.exec(text)![0].length / 4 })).filter(row => row.text)
  let at = 0
  let bad: { bad: number; why: string } | null = null
  const fail = (line: number, why: string) => { bad ??= { bad: line, why } }
  const block = (deep: number, after: number): Line[] => {
    const out: Line[] = []
    while (!bad && at < rows.length && rows[at]!.deep >= deep) {
      const row = rows[at]!
      if (row.deep !== deep) { fail(row.line, 'is pushed in too far'); break }
      at += 1
      if (COMMANDS.includes(row.text as Command)) { out.push({ line: row.line, does: row.text as Command }); continue }
      const [, word, condition] = /^(while|if|elif|else)\b\s*(.*?)\s*:$/.exec(row.text) ?? []
      const when = condition ? conditionOf(condition) : null
      if (!word || (word === 'else') !== !condition || (condition && !when)) { fail(row.line, `says "${row.text}"`); break }
      const inside = block(deep + 1, row.line)
      const before = out.at(-1)
      if (word === 'while') out.push({ line: row.line, loop: when!, inside })
      else if (word === 'if') out.push({ line: row.line, ways: [{ line: row.line, when, inside }] })
      else if (before && 'ways' in before && before.ways.at(-1)!.when) before.ways.push({ line: row.line, when, inside })
      else fail(row.line, `has "${word}" with no "if" before it`)
    }
    if (!out.length) fail(after, 'has nothing in it')
    return out
  }
  const lines = block(0, 1)
  return bad ?? { lines }
}

const HOLE = /_{3,}/
export const programPieces = (code: string) => code.split(HOLE)
export const programWith = (q: Pick<DriveRoverInput, 'code'>, put: readonly (string | null)[]) => programPieces(q.code).map((piece, i) => piece + (put[i] ?? '')).join('')

// ---- The drive -------------------------------------------------------------------------------

/** One thing the rover does, or one question a line asks. `at` and `faces` are where it stands before it. */
export interface RoverStep { line: number; does: 'forward' | 'left' | 'right' | 'ask'; at: Place; faces: number; yes?: boolean }
/** home: every goal reached. shut, none: a closed road, or no road. short: the program ended. endless: it never would. */
export type RoverEnd = 'home' | 'shut' | 'none' | 'short' | 'endless'
export interface RoverRun { map: RoadMap; steps: RoverStep[]; end: RoverEnd; at: Place; faces: number; reached: Place[]; left: number }

/** A loop that comes round to where it was is known to be endless long before this. It only bounds loops inside loops. */
const MOST = 2000
export function drive(q: DriveRoverInput, lines: readonly Line[], map = roadMapOf(q)): RoverRun {
  const steps: RoverStep[] = []
  let at: Place = q.start.at
  let faces = FACES.indexOf(q.start.faces)
  let end: RoverEnd | null = null
  const reached = new Map<string, Place>()
  const goals = new Set(q.goals.map(keyOf))
  const arrive = () => { if (goals.has(keyOf(at))) reached.set(keyOf(at), at); if (reached.size === goals.size) end = 'home' }
  const open = (way: number) => { const to = on(at, (faces + way + 4) % 4); return map.has(at, to) && !map.shut(at, to) }
  const holds = (condition: Condition) => condition.any.some(all => all.every(({ not, test }) =>
    not !== (test === 'at_goal()' ? goals.has(keyOf(at)) : open(test === 'road_ahead()' ? 0 : test === 'road_left()' ? -1 : 1))))
  const ask = (line: number, condition: Condition) => { const yes = holds(condition); steps.push({ line, does: 'ask', at, faces, yes }); return yes }
  const run = (list: readonly Line[]): void => {
    for (const one of list) {
      if (end) return
      if (steps.length > MOST) { end = 'endless'; return }
      if ('does' in one) {
        const does = one.does.slice(0, -2) as 'forward' | 'left' | 'right'
        steps.push({ line: one.line, does, at, faces })
        if (does !== 'forward') { faces = (faces + (does === 'left' ? 3 : 1)) % 4; continue }
        const to = on(at, faces)
        if (!map.has(at, to)) end = 'none'
        else if (map.shut(at, to)) end = 'shut'
        else { at = to; arrive() }
      } else if ('loop' in one) {
        // The same place, the same way round, at the same line, with the same goals behind it: it would go on for ever.
        const seen = new Set<string>()
        while (!end && ask(one.line, one.loop)) {
          const now = `${keyOf(at)} ${faces} ${reached.size}`
          if (seen.has(now)) { end = 'endless'; return }
          seen.add(now)
          run(one.inside)
        }
      } else {
        const way = one.ways.find(({ line, when }) => !when || ask(line, when))
        if (way) run(way.inside)
      }
    }
  }
  run(lines)
  return { map, steps, end: end ?? 'short', at, faces, reached: [...reached.values()], left: goals.size - reached.size }
}

// ---- The question ----------------------------------------------------------------------------

type HoleKind = 'command' | 'condition'
const holeKinds = (q: Pick<DriveRoverInput, 'code'>): (HoleKind | null)[] => q.code.split('\n').flatMap(row => {
  const holes = row.split(HOLE).length - 1
  if (!holes) return []
  if (holes === 1 && HOLE.exec(row.trim())![0] === row.trim()) return ['command' as const]
  return Array.from({ length: holes }, () => (holes === 1 && /^\s*(while|if|elif)\s+_{3,}\s*:\s*$/.test(row) ? 'condition' as const : null))
})
/** What each hole wants, for the page. */
export const roverHoles = (q: Pick<DriveRoverInput, 'code'>): HoleKind[] => holeKinds(q).map(is => is ?? 'command')
/** What may go in a condition: the right one, its opposite, and others, as many as asked for. */
function conditionsFor(answers: readonly string[], most: number): string[] {
  const other = (text: string) => (text.startsWith('not ') ? text.slice(4) : `not ${text}`)
  return [...new Set([...answers, ...answers.map(one => (/\s(and|or)\s/.test(one) ? '' : other(one))), 'road_ahead()', 'at_goal()', 'road_left()'].filter(Boolean))].slice(0, Math.max(most, answers.length))
}
export interface RoverTile { id: string; says: string; is: HoleKind }
export function roverTiles(q: Pick<DriveRoverInput, 'code' | 'answers'>): RoverTile[] {
  const kinds = holeKinds(q)
  const of = (is: HoleKind) => q.answers.filter((_, i) => kinds[i] === is)
  const tiles = (is: HoleKind, all: readonly string[]) => all.map((says): RoverTile => ({ id: says, says, is }))
  // Alone it has three to choose from. Beside another hole the question is which way round it goes.
  return [...(of('command').length ? tiles('command', COMMANDS) : []), ...(of('condition').length ? tiles('condition', conditionsFor([...new Set(of('condition'))], q.answers.length > 1 ? 2 : 3).sort()) : [])]
}
const fits = (q: DriveRoverInput, spaces: Spaces) => {
  const kinds = holeKinds(q)
  const tiles = roverTiles(q)
  return spaces.length === kinds.length && spaces.every((id, i) => id === null || tiles.some(tile => tile.id === id && tile.is === kinds[i]))
}
/** What the rover does with this answer, or null while the program cannot be read. */
export function roverRun(q: DriveRoverInput, spaces: readonly (string | null)[]): RoverRun | null {
  const program = readProgram(programWith(q, spaces))
  return 'bad' in program ? null : drive(q, program.lines)
}

const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
const TIMES = ['', '', 'twice', 'three times', 'four times', 'five times', 'six times']
/** Where it is, in what can be seen. A corner is called by when it was first come to, however often the rover is there again. */
function namesOf({ map, steps, at, end }: RoverRun) {
  const known: string[] = []
  const came = [...steps.filter(step => step.does === 'forward').map(step => keyOf(step.at)), keyOf(at)]
  for (const place of came) if (!known.includes(place)) known.push(place)
  const now = keyOf(at)
  const looks = map.looks(at)
  const number = known.slice(1).filter(key => map.looks(key.split(',').map(Number) as [number, number]) === 'corner').indexOf(now) + 1
  const where = now === known[0] ? 'at the start' : looks === 'along' ? 'part way along the road' : looks === 'end' ? 'at the end of the road' : ORDER[number - 1] ? `at the ${ORDER[number - 1]} corner` : `at corner ${number}`
  // Where it could not go on it did not leave, so the last step does not count as coming back.
  const been = came.slice(0, end === 'none' || end === 'shut' ? -2 : -1)
  return { where, Where: where[0]!.toUpperCase() + where.slice(1), again: where.startsWith('at') && been.includes(now), moved: known.length > 1 }
}
/** How it turned since it last drove, in the words of what was seen, or nothing when it faces as it did. */
function turnedBy(steps: readonly RoverStep[]): string {
  const moves = steps.filter(step => step.does !== 'ask').map(step => step.does)
  const turns = moves.slice(moves.lastIndexOf('forward') + 1)
  const net = (((turns.filter(one => one === 'right').length - turns.filter(one => one === 'left').length) % 4) + 4) % 4
  if (net === 0) return ''
  if (net === 2) return 'turned round'
  const same = turns.every(one => one === turns[0]) ? turns[0]! : net === 1 ? 'right' : 'left'
  return turns.length === 1 || !turns.every(one => one === turns[0]) ? `turned ${same}` : `turned ${same} ${TIMES[turns.length] ?? `${turns.length} times`}`
}
/** What an endless program does over and over: the steps since everything was last just as it is now. */
function roundOf(steps: readonly RoverStep[]): readonly RoverStep[] {
  const same = (a: RoverStep, b: RoverStep) => a.line === b.line && a.does === b.does && a.faces === b.faces && keyOf(a.at) === keyOf(b.at)
  const last = steps.at(-1)!
  let from = steps.length - 1
  while (from > 0 && !same(steps[from - 1]!, last)) from -= 1
  return steps.slice(from)
}
/** What happened, in the order it was seen: the corner, the way it went there, and what that road was. It never says
    which line to change. */
export function roverSaid(run: RoverRun): string {
  const { steps, end, left, reached } = run
  const { where, Where, again, moved } = namesOf(run)
  if (end === 'endless') {
    const round = roundOf(steps)
    if (round.some(step => step.does === 'forward')) return 'It drives the same roads again and again, and the program never ends.'
    return `${moved ? `${Where} it` : 'It'} ${round.some(step => step.does !== 'ask') ? 'only turns' : 'waits'}, and the program never ends.`
  }
  if (end === 'short') {
    const missing = reached.length ? `${left === 1 ? 'one goal is' : `${left} goals are`} left` : left === 1 ? 'the rover is not there yet' : 'the rover has reached no goal yet'
    return moved ? `The program ended ${again ? 'back ' : ''}${where}, and ${missing}.` : 'The program ended, and the rover has not left the start.'
  }
  const turned = turnedBy(steps.slice(0, -1))
  const road = end === 'shut' ? 'that road is closed' : turned ? 'there is no road that way' : 'there is no road ahead'
  if (again) return `Back ${where} it ${turned || 'drove straight on'}, and ${road}.`
  return turned ? `It ${turned} ${where}, and ${road}.` : `${Where} it drove straight on, and ${road}.`
}

/** Every answer there can be, as long as there are not too many to try. */
function* answersTo(q: DriveRoverInput, at = 0, spaces: string[] = []): Generator<string[]> {
  const kinds = holeKinds(q)
  if (at === kinds.length) { yield spaces; return }
  for (const tile of roverTiles(q)) if (tile.is === kinds[at]) yield* answersTo(q, at + 1, [...spaces, tile.id])
}

export const driveRoverInput = driveRoverShape.superRefine((input, ctx) => {
  const say = (code: keyof typeof driveRoverFixes, path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', params: advice(driveRoverFixes, code), path, message })
  const before = ctx.issues.length
  input.roads.forEach((road, i) => road.slice(1).forEach((to, k) => {
    const from = road[k]!
    if ((from[0] !== to[0]) === (from[1] !== to[1])) say('rover-road-bent', ['roads', i, k + 1], `The road from (${from.join(', ')}) to (${to.join(', ')}) is not straight.`)
  }))
  if (ctx.issues.length > before) return
  const map = roadMapOf(input)
  const places = new Set(map.places.map(keyOf))
  const spots: [Place, (string | number)[], string][] = [[input.start.at, ['start', 'at'], 'The start'], ...input.goals.map((goal, i): [Place, (string | number)[], string] => [goal, ['goals', i], 'A goal'])]
  for (const [at, path, what] of spots) if (!places.has(keyOf(at))) say('rover-off-road', path, `${what} is at (${at.join(', ')}), where no road goes.`)
  if (input.goals.some(goal => keyOf(goal) === keyOf(input.start.at))) say('rover-off-road', ['goals'], 'A goal is where the rover starts, so it is there before it drives.')
  input.closed?.forEach(([a, b], i) => { if (!map.has(a, b)) say('rover-closed-nowhere', ['closed', i], `There is no road from (${a.join(', ')}) to (${b.join(', ')}).`) })
  if (ctx.issues.length > before) return
  const near = new Set([keyOf(input.start.at)])
  const next: Place[] = [input.start.at]
  for (let at = next.pop(); at; at = next.pop()) for (const faces of [0, 1, 2, 3]) {
    const to = on(at, faces)
    if (map.has(at, to) && !map.shut(at, to) && !near.has(keyOf(to))) { near.add(keyOf(to)); next.push(to) }
  }
  input.goals.forEach((goal, i) => { if (!near.has(keyOf(goal))) say('rover-no-way', ['goals', i], `No open road leads from the start to (${goal.join(', ')}).`) })
  const kinds = holeKinds(input)
  if (kinds.length !== input.answers.length) say('rover-holes-differ', ['code'], `The program has ${kinds.length} ${kinds.length === 1 ? 'hole' : 'holes'} (___) and "answers" has ${input.answers.length}.`)
  if (kinds.includes(null)) say('rover-hole-misplaced', ['code'], 'A hole stands where neither a command nor a condition goes.')
  if (ctx.issues.length > before) return
  const program = readProgram(programWith(input, input.answers))
  if ('bad' in program) return say('rover-program-unread', ['code'], `Line ${program.bad} of the program ${program.why}.`)
  const run = drive(input, program.lines, map)
  if (run.end !== 'home') return say('rover-program-misses', ['code'], `With these answers the rover does not reach ${input.goals.length > 1 ? 'every goal' : 'the goal'}. ${roverSaid(run)} It is then at (${run.at.join(', ')}). One forward() drives one step, as from (0, 0) to (1, 0).`)
  if (![...answersTo(input)].some(spaces => roverRun(input, spaces)?.end !== 'home')) say('rover-any-answer', ['code'], 'The rover reaches the goal whatever is put in the holes.')
})

export const driveRoverType: LessonType<DriveRoverInput, Spaces> = {
  kind: 'drive-rover',
  name: 'Drive the Rover',
  does: 'Drive the Rover',
  purpose: 'The learner finishes a small Python program, and a rover drives the roads of a planet just as it says.',
  task: 'Bring the rover to its goal',
  warnWithoutWhy: true,
  input: driveRoverInput as unknown as z.ZodType<DriveRoverInput>,
  question: {
    first: 'Fill Every Line First',
    inParts: true,
    answer: z.array(z.string().nullable()),
    begin: q => q.answers.map(() => null),
    valid: fits,
    canCheck: (_, a) => a.every(id => id !== null),
    judge(q, a) {
      const run = roverRun(q, a)
      return !run ? null : run.end === 'home' ? { outcome: 'right' } : { outcome: 'wrong', note: roverSaid(run) }
    },
    reveal: q => [...q.answers],
    rightWords: q => q.answers.join(', then '),
    why: q => q.why ?? '',
    everyNote(q) {
      let longest = ''
      for (const spaces of answersTo(q)) {
        const run = roverRun(q, spaces)
        const says = run && run.end !== 'home' ? roverSaid(run) : ''
        if (says.length > longest.length) longest = says
      }
      return [longest]
    },
    act: (q, a, call) => {
      const done = actOnSpaces(roverTiles(q), a, call, 'space', true)
      return !done.ok || fits(q, done.value) ? done : { ok: false, fix: 'A command goes on a line of its own, and a condition after "while" or "if".' }
    },
    offers: (q, a) => offersForSpaces(roverTiles(q), a, 'space', true),
  },
  example: {
    prompt: 'Drive the rover to the star.',
    roads: [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]], [[1, 0], [1, 2]]],
    start: { at: [0, 0], faces: 'east' },
    goals: [[1, 1]],
    code: '___\n___\n___',
    answers: ['forward()', 'left()', 'forward()'],
    why: '`left()` turns the rover where it stands, so the `forward()` after it is what drives it to the star.',
  },
  advice: [
    'Send the right program. Syntax makes the tiles, drives the rover and writes the reply, and any program that gets there is right.',
    'forward() drives one step of the map, as from [0, 0] to [1, 0], so a road from [0, 0] to [2, 0] takes two. left() and right() turn on the spot. Conditions: at_goal(), road_ahead(), road_left(), road_right(), with not, and, or.',
    'closed shuts a road that can be seen: road_ahead(), road_left() and road_right() are False there, and driving into it ends the drive. It is what makes an if needed.',
    'Go up in steps: commands in a row, then "while not at_goal():", then an if, then both.',
    'One or two holes are enough in a program with a loop. Commands in a row may all be holes.',
  ],
}
