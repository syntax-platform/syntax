import { describe, expect, it } from 'vitest'
import { brokenClues, thingTiles, type SolveCluesInput } from '../src/index.js'
import { readClue, solveCluesInput, solveCluesType } from '../src/lesson-types/solve-clues.js'
import { tidyPages } from '../src/plan.js'

const q = solveCluesType.question!
const read = (input: unknown) => solveCluesInput.parse(input) as SolveCluesInput
const refusal = (input: unknown) => {
  const result = solveCluesInput.safeParse(input)
  const issue = result.success ? undefined : result.error.issues[0] as unknown as { params?: { code: string; fix: string }; message: string }
  return issue && { code: issue.params?.code, fix: issue.params?.fix ?? '', says: issue.message }
}
const race = (clues: string[], names = ['Ana', 'Ben', 'Caro', 'Dev']) => ({ prompt: 'Who came where?', things: names, places: ['1st', '2nd', '3rd', '4th', '5th', '6th'].slice(0, names.length), clues })

describe('reading a clue', () => {
  const things = ['Ana', 'Ana Maria', 'the Moon']
  const places = ['The Hague', 'Monday', '1st']
  it.each([
    ['Ana is 1st', { t: 'at', thing: 0, places: [2], not: false }],
    ["“Ana” is not 'The Hague' or \"1st\"", { t: 'at', thing: 0, places: [0, 2], not: true }],
    ["Ana isn't in The Hague.", { t: 'at', thing: 0, places: [0], not: true }],
    ['Ana Maria finished 1st or on Monday', { t: 'at', thing: 1, places: [2, 1], not: false }],
    ['The Moon did not come before Ana', { t: 'pair', a: 2, b: 0, relation: 'before', not: true }],
    ["Ana doesn't sit next to the Moon", { t: 'pair', a: 0, b: 2, relation: 'next to', not: true }],
    ['Ana came right after Ana Maria', { t: 'pair', a: 0, b: 1, relation: 'just after', not: false }],
  ])('%s', (text, clue) => expect(readClue(text, things, places)).toEqual(clue))

  it('reads a name without its brackets, and first and last', () => {
    const steps = ['Sputnik (first satellite)', 'Gagarin (first human)', 'Moon landing']
    expect(readClue('Sputnik is just before Gagarin (first human)', steps, ['1957', '1961', '1969'])).toEqual({ t: 'pair', a: 0, b: 1, relation: 'just before', not: false })
    const moves = ['Price up, sales up', 'Price up, sales down', 'Price down, sales up']
    expect(readClue('Moon landing is Price up, sales up or Price up, sales down', steps, [...moves, 'Neither'])).toEqual({ t: 'at', thing: 2, places: [0, 1], not: false })
    expect(readClue('Moon landing is not Price up, sales down', steps, moves)).toEqual({ t: 'at', thing: 2, places: [1], not: true })
    expect(readClue('Moon landing is last', steps, ['1957', '1961', '1969'])).toEqual({ t: 'at', thing: 2, places: [2], not: false })
    expect(readClue('Lee is 1st', ['Lee (father)', 'Lee (son)', 'Kim'], ['1st', '2nd', '3rd'])).toBeNull()
  })

  it.each(['Ana hates Monday', 'Ana never came 1st', 'Ana is almost 1st', 'Ana is neither 1st nor Monday', 'Ana is before Ana', 'Ana is not not 1st', 'Ana is 1st or', 'Bob is 1st', 'Ana is 1st, 1st', 'Ana is 1st if the Moon is on Monday', '1st is Ana', 'Ana'])(
    'never guesses at "%s"', text => expect(readClue(text, things, places)).toBeNull())
})

describe('solving', () => {
  it('explains the answer from the clues, and never shows the things in their order', () => {
    const input = read(solveCluesType.example)
    expect(q.judge(input, input.things)?.outcome).toBe('right')
    expect(thingTiles(input).map(tile => tile.says)).toEqual(['Copper', 'Iron', 'Magnesium', 'Zinc'])
    expect(q.why(input)).toBe("**Iron: 3rd.** Not 1st or 2nd: “Iron is 3rd or 4th”. Not 4th: “Iron is before Copper”.\n**Zinc: 2nd.** Not 1st: “Zinc is not 1st”. Not 4th: “Iron is before Copper”.\nNow the clues leave only **Magnesium: 1st** and **Copper: 4th**.")
  })

  it('never lets the pieces lie in the order of the answer, forwards or backwards', () => {
    const names = ['Ana', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay']
    for (const n of [3, 4, 5, 6]) for (const things of [names.slice(0, n), names.slice(0, n).reverse()]) {
      const lie = thingTiles({ things }).map(tile => tile.id)
      expect([...lie].sort()).toEqual([...things].sort())
      expect(lie).not.toEqual(things)
      expect([...lie].reverse()).not.toEqual(things)
    }
  })

  it('says the way in as a teacher would: in one sentence, or less where it takes many clues', () => {
    const after = (things: string[], clues: string[]) => q.after!(q.why(read({ prompt: 'Who came in where?', things, places: ['1st', '2nd', '3rd', '4th'].slice(0, things.length), clues })))
    expect(q.after!(q.why(read(solveCluesType.example)))).toBe('Start with **Iron**. Iron is 3rd or 4th, and Iron is before Copper, so only **3rd** is left.')
    expect(after(['Ana', 'Ben', 'Cleo', 'Dev'], ['Ana is before Cleo', 'Ben is just after Ana', 'Dev is not next to Ben', 'Cleo is 2nd or 3rd'])).toBe('Start with **Cleo**. Only **3rd** fits every clue.')
  })

  it('refuses a clue that is not true of the order, and says where the things are', () => {
    const planets = { prompt: 'Closest to the Sun first.', things: ['Venus', 'Earth', 'Mars', 'Jupiter'], places: ['1st', '2nd', '3rd', '4th'], clues: ['Venus is just before Earth', 'Earth is not 1st or 2nd', 'Jupiter is after Mars'] }
    expect(refusal(planets)).toMatchObject({ code: 'solve-clues-false', says: '"Earth is not 1st or 2nd" is not true of the order you gave: there, Earth is 2nd.' })
    expect(refusal({ ...planets, clues: ['Mars is next to Venus', 'Jupiter is 4th'] })?.says).toContain('Mars is 3rd and Venus is 1st')
  })

  it('shows both orders when the clues agree with each other and not with the list', () => {
    const mixed = race(['Dev is 1st or 2nd', 'Dev is not next to Ben', 'Caro is just before Ben', 'Ana is before Caro', 'Dev is before Ana'])
    const found = refusal(mixed)!
    expect(found).toMatchObject({ code: 'solve-clues-false', says: expect.stringContaining('Dev, Ana, Caro, Ben') })
    expect(refusal({ ...mixed, things: ['Dev', 'Ana', 'Caro', 'Ben'] })?.code).not.toBe('solve-clues-false')
  })

  it('refuses more than one answer, and the clues it offers really settle it', () => {
    for (const clues of [['Ana is before Ben', 'Ben is before Dev'], ['Dev is not 1st', 'Ana is not 4th'], ['Caro is not next to Ana', 'Ben is before Dev']]) {
      const open = race(clues)
      const found = refusal(open)!
      expect(found).toMatchObject({ code: 'solve-clues-open', says: expect.stringMatching(/answers fit these clues, and only yours may/) })
      const offered = [...found.fix.matchAll(/"([^"]+)"/g)].map(match => match[1]!)
      expect(refusal({ ...open, clues: [...open.clues, ...offered] })).toBeUndefined()
    }
  })

  it('refuses clues that only tell, clues it cannot read, and lists that do not match', () => {
    expect(refusal(race(['Ana is 1st', 'Ben is 2nd', 'Caro is 3rd']))?.code).toBe('solve-clues-told')
    expect(refusal(race(['Ana is not 2nd or 3rd or 4th', 'Ben is not 1st or 3rd or 4th', 'Caro is 3rd']))?.code).toBe('solve-clues-told')
    expect(refusal(race(['Ana is faster than Ben', 'Ben is 1st']))).toMatchObject({ code: 'solve-clues-unread', fix: expect.stringContaining('"Ana is before Ben"') })
    expect(refusal({ ...race(['Ana is 1st', 'Ben is 2nd']), places: ['1st', '2nd', '3rd'] })?.code).toBe('solve-clues-count')
    expect(refusal(race(['Ana is 1st', 'Ben is 2nd'], ['Ana', 'Ben', 'ana', 'Dev']))?.code).toBe('solve-clues-same')
  })

  it('refuses clues that read the answer out, and offers others that are true of it', () => {
    for (const names of [['Ana', 'Ben', 'Caro'], ['Ana', 'Ben', 'Caro', 'Dev'], ['Ana', 'Ben', 'Caro', 'Dev', 'Eve', 'Fay']]) {
      const input = race(names.slice(1).map((name, i) => `${names[i]} is before ${name}`), names)
      const found = refusal(input)!
      expect(found).toMatchObject({ code: 'solve-clues-told', says: expect.stringContaining('a step at a time') })
      const better = { ...input, clues: JSON.parse(/\[.*\]/.exec(found.fix)![0]) as string[] }
      expect(refusal(better)).toBeUndefined()
    }
  })

  it('counts a run of steps beside a place told outright as reading the answer out', () => {
    expect(refusal(race(['Ana is 1st or 2nd', 'Ben is just before Caro', 'Dev is 4th', 'Ana is before Ben']))?.code).toBe('solve-clues-told')
    expect(refusal(race(['Ana is 1st or 2nd', 'Ben is just before Caro', 'Caro is before Dev', 'Dev is after Eve', 'Eve is not 2nd'].slice(0, 3)))?.code).toBe('solve-clues-told')
    expect(refusal(race(['Ana is 1st', 'Ben is before Dev', 'Caro is not 2nd', 'Dev is not 3rd', 'Ben is not next to Dev']))).toBeUndefined()
  })

  it('answers for the biggest puzzle at once', () => {
    const names = ['A1', 'B1', 'C1', 'D1', 'E1', 'F1']
    const start = performance.now()
    expect(refusal(race(['A1 is not 1st', 'B1 is not 1st', 'C1 is not 1st', 'D1 is not 1st', 'E1 is not 1st', 'F1 is not 2nd', 'A1 is not 3rd', 'B1 is not 4th'].map(clue => clue.replace('A1 is not 1st', 'A1 is not 5th').replace('F1 is not 2nd', 'F1 is not 3rd')), names))?.code).toBe('solve-clues-open')
    const input = read(race(['A1 is before C1', 'B1 is before D1', 'C1 is just before D1', 'D1 is before E1', 'E1 is before F1', 'A1 is not 2nd', 'F1 is not 1st', 'C1 is not next to F1'], names))
    q.why(input)
    q.hints!(input, input.places.map(() => null))
    expect(performance.now() - start).toBeLessThan(1000)
  })

  it('begins a hint with one clue when a step takes three', () => {
    const hard = read({ prompt: 'x', things: ['Jan', 'Kit', 'Lee', 'Mo'], places: ['1st', '2nd', '3rd', '4th'], clues: ['Jan is before Lee', 'Kit is next to Lee', 'Mo is not next to Jan', 'Kit is 2nd or 4th'] })
    const hints = q.hints!(hard, [null, null, null, null])
    expect(hints[0]).toMatch(/^Start with “[^”]+”[^“]*$/)
    expect(hints.at(-1)).toMatch(/^Only .+ is left for .+\.$/)
  })

  // Every board of a puzzle, right or wrong, filled or half filled, gets words that are true of it.
  it('is right about every board', () => {
    const input = read(solveCluesType.example)
    const answer = input.things
    const boards: (string | null)[][] = [[]]
    for (let i = 0; i < 4; i += 1) boards.push(...boards.filter(board => board.length === i).flatMap(board => [null, ...input.things].filter(name => name === null || !board.includes(name)).map(name => [...board, name])))
    for (const board of boards.filter(one => one.length === 4)) {
      const right = board.every((name, i) => name === answer[i])
      const full = board.every(Boolean)
      const [hint] = q.hints!(input, board)
      expect(hint!.startsWith('Something has to move')).toBe(board.some((name, i) => name !== null && name !== answer[i]))
      if (!full) continue
      expect(q.judge(input, board)!.outcome).toBe(right ? 'right' : 'wrong')
      expect(brokenClues(input, board).length > 0).toBe(!right)
      if (!right) expect(q.judge(input, board)!.note).toContain('is not true here')
    }
  })
})

describe('a puzzle sent with only the clues it is about', () => {
  const places = ['1st', '2nd', '3rd', '4th', '5th']
  const sent = (things: string[], clues: string[], said: object = {}) => (tidyPages([{ kind: 'solve-clues', ...said, input: { prompt: 'Put all of them in order.', things, places: places.slice(0, things.length), clues } }], 'logic puzzles') as { before?: { text: string }[]; input: SolveCluesInput }[])[0]!

  it('is finished with true clues that never give a place away', () => {
    const names = ['Ali', 'Ben', 'Cara', 'Dan', 'Eve']
    for (let n = 0; n < 60; n++) {
      const things = [...names].sort((a, b) => ((a.charCodeAt(0) * 7 + n * 13) % 11) - ((b.charCodeAt(1) * 5 + n * 17) % 11)).slice(0, 4 + (n % 2))
      const one = [`${things[2]} is not 1st`, `${things[0]} is before ${things[3]}`, `${things[1]} is not next to ${things[3]}`, `${things[1]} is next to ${things[2]}`][n % 4]!
      const { input } = sent(things, [one])
      expect(solveCluesInput.safeParse(input).success, JSON.stringify(input)).toBe(true)
      expect(input.clues[0]).toBe(one)
      expect(input.clues.filter(clue => / is \d\w\w$/.test(clue)), JSON.stringify(input)).toEqual([])
      // Every place the explanation names is the right one.
      const told = [...q.why(input).matchAll(/\*\*(\w+): (\w+)\.?\*\*/g)]
      expect(told.length).toBe(things.length)
      for (const [, thing, place] of told) expect(input.places[input.things.indexOf(thing!)], q.why(input)).toBe(place)
      const either = input.clues.filter(clue => / or /.test(clue)).map(clue => clue.split(' ')[0])
      expect(input.clues.filter(clue => / is not \d/.test(clue) && either.includes(clue.split(' ')[0])), JSON.stringify(input)).toEqual([])
    }
  })

  it('says nothing of the clues any more, because there are others now', () => {
    const page = sent(['Dan', 'Ali', 'Eve', 'Gil'], ['Dan is before Gil'], { before: [{ text: "Four runners: Dan, Eve, Ali and Gil. Two clues, both 'before' clues. The race was short." }] })
    expect(page.before).toBeUndefined()
    expect(page.input.prompt).toMatch(/^Four runners: Dan, Eve, Ali and Gil\. The race was short\. /)
    expect(page.input.prompt).not.toContain('Two clues')
    // One that needed nothing keeps its words.
    const whole = sent(['Magnesium', 'Zinc', 'Iron', 'Copper'], ['Iron is 3rd or 4th', 'Iron is before Copper', 'Zinc is not 1st'], { before: [{ text: 'Three clues are enough.' }] })
    expect(whole.input.prompt).toMatch(/^Three clues are enough\. /)
  })
})

it('adds no clue about an order to places that have none', () => {
  const things = ['Buyers want more', 'Buyers want less', 'Sellers offer more', 'Sellers offer less']
  const clues = ['Buyers want more is Price up, sales up', 'Sellers offer less is Price up, sales down']
  const [page] = tidyPages([{ kind: 'solve-clues', input: { prompt: 'Match each cause.', things, places: ['Price up, sales up', 'Price down, sales down', 'Price down, sales up', 'Price up, sales down'], clues } }]) as { input: { clues: string[] } }[]
  expect(page!.input.clues.length).toBeGreaterThan(2)
  expect(page!.input.clues.join()).not.toMatch(/next to|before|after/)
})
