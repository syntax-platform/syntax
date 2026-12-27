import { describe, expect, it } from 'vitest'
import { driveRoverType, roverRun, roverTiles, type DriveRoverInput } from '../src/lesson-types/drive-rover.js'

const { question, input: schema, example } = driveRoverType
const loop = (more: Partial<DriveRoverInput> = {}): DriveRoverInput => ({
  prompt: 'Drive the rover to the ring.', roads: [[[0, 0], [3, 0], [3, 2]]], start: { at: [0, 0], faces: 'east' }, goals: [[3, 2]],
  code: 'while not at_goal():\n    if ___:\n        forward()\n    else:\n        left()', answers: ['road_ahead()'], ...more,
})
const said = (q: DriveRoverInput, spaces: string[]) => { const verdict = question!.judge(q, spaces); return verdict?.outcome === 'wrong' ? verdict.note : verdict?.outcome }
const faults = (q: unknown) => { const read = schema.safeParse(q); return read.success ? [] : read.error.issues.map(issue => (issue as { params?: { code?: string } }).params?.code) }

describe('drive the rover', () => {
  it('does what the program says, one road at a time', () => {
    const run = roverRun(example, example.answers)!
    expect(run.steps.map(({ line, does, at }) => [line, does, at.join()])).toEqual([[1, 'forward', '0,0'], [2, 'left', '1,0'], [3, 'forward', '1,0']])
    expect(run.end).toBe('home')
  })
  it('takes any program that gets there', () => {
    const round = { ...example, code: '___\n___\n___\n___\n___\n___', answers: ['forward()', 'left()', 'forward()', 'left()', 'left()', 'left()'] }
    expect(said(round, ['left()', 'right()', 'forward()', 'left()', 'forward()', 'left()'])).toBe('right')
  })
  it('asks before each road, and goes round until it is there', () => {
    const run = roverRun(loop(), ['road_ahead()'])!
    expect(run.end).toBe('home')
    expect(run.steps.filter(step => step.does === 'ask' && step.line === 1).map(step => step.yes)).toEqual([true, true, true, true, true, true])
  })
  it.each([
    [['forward()', 'right()', 'forward()'], 'It turned right at the first corner, and there is no road that way.'],
    [['left()', 'left()', 'forward()'], 'It turned round at the start, and there is no road that way.'],
    [['forward()', 'forward()', 'forward()'], 'At the second corner it drove straight on, and there is no road ahead.'],
    [['forward()', 'left()', 'left()'], 'The program ended at the first corner, and the rover is not there yet.'],
    [['left()', 'left()', 'left()'], 'The program ended, and the rover has not left the start.'],
  ])('says what %j did', (spaces, note) => expect(said(example, spaces)).toBe(note))
  it('says that a road is closed', () => {
    const q = { ...example, closed: [[[1, 0], [2, 0]]] as DriveRoverInput['closed'] }
    expect(said(q, ['forward()', 'forward()', 'left()'])).toBe('At the first corner it drove straight on, and that road is closed.')
  })
  it('names a turn by what was seen, however many commands made it', () => {
    const five = (...answers: string[]) => said({ ...example, code: '___\n___\n___\n___\n___' }, answers)
    expect(five('forward()', 'left()', 'left()', 'left()', 'forward()')).toBe('It turned left three times at the first corner, and there is no road that way.')
    expect(five('forward()', 'right()', 'left()', 'right()', 'forward()')).toBe('It turned right at the first corner, and there is no road that way.')
    expect(five('left()', 'left()', 'forward()', 'left()', 'left()')).toBe('It turned round at the start, and there is no road that way.')
    expect(five('forward()', 'forward()', 'left()', 'right()', 'forward()')).toBe('At the second corner it drove straight on, and there is no road ahead.')
  })
  it('calls a corner by one name, also when the rover is there again', () => {
    const back = (...answers: string[]) => said({ ...example, code: answers.map(() => '___').join('\n') }, answers)
    const round = ['forward()', 'forward()', 'left()', 'left()', 'forward()']
    expect(back(...round, 'left()', 'forward()')).toBe('Back at the first corner it turned left, and there is no road that way.')
    expect(back(...round)).toBe('The program ended back at the first corner, and the rover is not there yet.')
    expect(back(...round, 'forward()')).toBe('The program ended back at the start, and the rover is not there yet.')
    expect(back(...round, 'forward()', 'forward()')).toBe('Back at the start it drove straight on, and there is no road ahead.')
  })
  it('names a place by what is seen there, and counts only corners', () => {
    const map = { ...example, roads: [[[0, 0], [3, 0], [3, 2], [5, 2]]] as DriveRoverInput['roads'], goals: [[4, 2]] as DriveRoverInput['goals'] }
    const drives = (...answers: string[]) => said({ ...map, code: answers.map(() => '___').join('\n') }, answers)
    const [F, L, R] = ['forward()', 'left()', 'right()']
    expect(drives(F, L, F)).toBe('It turned left part way along the road, and there is no road that way.')
    expect(drives(F, F)).toBe('The program ended part way along the road, and the rover is not there yet.')
    expect(drives(F, F, F, F)).toBe('At the first corner it drove straight on, and there is no road ahead.')
    expect(drives(F, F, F, L, F, F, F)).toBe('At the second corner it drove straight on, and there is no road ahead.')
    expect(said({ ...map, goals: [[3, 2]], code: 'while ___:\n    forward()\nleft()\nleft()\nwhile road_ahead():\n    forward()', start: { at: [3, 0], faces: 'west' } }, ['road_ahead()'])).toBe('The program ended back at the start, and the rover is not there yet.')
    expect(said({ ...map, start: { at: [3, 0], faces: 'west' }, code: '___\n___\n___\n___' }, [F, F, F, F])).toBe('At the end of the road it drove straight on, and there is no road ahead.')
    expect(said({ ...map, start: { at: [3, 0], faces: 'west' }, code: '___\n___\n___' }, [F, R, F])).toBe('It turned right part way along the road, and there is no road that way.')
  })
  it('tells an author where the rover stood, and how far one forward() goes', () => {
    const issue = schema.safeParse({ ...example, roads: [[[0, 0], [2, 0], [2, 2]]], goals: [[2, 2]], code: 'forward()\n___\nforward()', answers: ['left()'] }).error!.issues[0]!
    expect(issue.message).toBe('With these answers the rover does not reach the goal. It turned left part way along the road, and there is no road that way. It is then at (1, 0). One forward() drives one step, as from (0, 0) to (1, 0).')
  })
  it('counts the goals that are left', () => {
    const two = { ...example, goals: [[1, 1], [2, 2]] as DriveRoverInput['goals'] }
    expect(said(two, ['forward()', 'left()', 'forward()'])).toBe('The program ended part way along the road, and one goal is left.')
    expect(said(two, ['forward()', 'left()', 'left()'])).toBe('The program ended at the first corner, and the rover has reached no goal yet.')
    expect(roverRun(two, ['forward()', 'left()', 'forward()'])!.left).toBe(1)
  })
  it('drives past a goal and is right as soon as it was at every one', () => {
    const q = loop({ goals: [[1, 0], [3, 2]], code: 'while ___:\n    forward()\nleft()\nwhile road_ahead():\n    forward()' })
    expect(faults(q)).toEqual([])
    expect(roverRun(q, ['road_ahead()'])).toMatchObject({ end: 'home', at: [3, 2], left: 0 })
    expect(said(q, ['at_goal()'])).toBe('The program ended, and the rover has not left the start.')
  })
  it('sees a closed road as no road, ahead and at both sides', () => {
    const shut = (test: string, closed: DriveRoverInput['closed']) => {
      const q = { ...example, roads: [[[0, 1], [2, 1]], [[1, 0], [1, 2]]], start: { at: [0, 1], faces: 'east' }, goals: [[2, 1]], closed, code: `forward()\nif ___:\n    left()\nforward()`, answers: [test] } as unknown as DriveRoverInput
      return roverRun(q, [test])!.steps.find(step => step.does === 'ask')!.yes
    }
    for (const [test, end] of [['road_ahead()', [2, 1]], ['road_left()', [1, 2]], ['road_right()', [1, 0]]] as const) {
      expect(shut(test, undefined)).toBe(true)
      expect(shut(test, [[[1, 1], [...end]]])).toBe(false)
      expect(shut(test, [[[...end], [1, 1]]])).toBe(false)
      expect(shut(`not ${test}`, [[[1, 1], [...end]]])).toBe(true)
    }
  })
  it('takes the first way of an if that holds, and no other', () => {
    const q = loop({ roads: [[[0, 1], [2, 1]], [[1, 0], [1, 2]]], start: { at: [0, 1], faces: 'east' }, goals: [[1, 0]], code: 'forward()\nif road_left() and not road_ahead():\n    left()\nelif ___:\n    right()\nelse:\n    left()\nforward()', answers: ['road_right()'] })
    expect(faults(q)).toEqual([])
    expect(roverRun(q, ['road_right()'])!.steps.map(({ line, does, yes }) => [line, does, yes])).toEqual([[1, 'forward', undefined], [2, 'ask', false], [4, 'ask', true], [5, 'right', undefined], [8, 'forward', undefined]])
    expect(roverRun(q, ['not road_right()'])!.steps.map(step => step.line)).toEqual([1, 2, 4, 7, 8])
  })
  it('names the place where a loop only turns or waits', () => {
    const q = loop({ code: 'forward()\nwhile ___:\n    left()\nwhile not at_goal():\n    forward()', answers: ['at_goal()'] })
    expect(said(q, ['not at_goal()'])).toBe('Part way along the road it only turns, and the program never ends.')
    const waits = loop({ code: 'forward()\nwhile not at_goal():\n    if ___:\n        forward()', answers: ['road_ahead()'] })
    expect(said(waits, ['not road_ahead()'])).toBe('Part way along the road it waits, and the program never ends.')
  })
  it('lets a long way through many roads end, and does not call it endless', () => {
    const rows = [0, 1, 2, 3, 4, 5, 6].flatMap(y => (y % 2 ? [[8, y], [0, y]] : [[0, y], [8, y]])) as [number, number][]
    const q = loop({ roads: [rows], goals: [[8, 6]], code: 'while not at_goal():\n    if ___:\n        forward()\n    elif road_left():\n        left()\n    else:\n        right()' })
    expect(faults(q)).toEqual([])
    expect(roverRun(q, ['road_ahead()'])!.steps.length).toBeGreaterThan(160)
    expect(said(q, ['road_ahead()'])).toBe('right')
  })
  it('knows its longest reply, so that the page keeps room for it', () => {
    const replies = ['forward()', 'left()', 'right()'].flatMap((a, _, all) => all.flatMap(b => all.map(c => said(example, [a, b, c])!))).filter(one => one !== 'right')
    expect(question!.everyNote!(example)[0]!.length).toBe(Math.max(...replies.map(one => one.length)))
  })
  it('stops a program that would never end', () => {
    expect(said(loop(), ['not road_ahead()'])).toBe('It turned left at the start, and there is no road that way.')
    const ring = loop({ code: 'while ___:\n    forward()\n    left()', roads: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]], [[1, 1], [2, 1]]], goals: [[2, 1]] })
    expect(said(ring, ['not at_goal()'])).toBe('It drives the same roads again and again, and the program never ends.')
    expect(said(loop({ code: 'while ___:\n    left()', answers: ['road_ahead()'] }), ['not at_goal()'])).toBe('It only turns, and the program never ends.')
  })
  it('makes the tiles itself, and lets a command be used again', () => {
    expect(roverTiles(example).map(tile => tile.id)).toEqual(['forward()', 'left()', 'right()'])
    expect(roverTiles(loop()).map(tile => tile.id)).toEqual(['at_goal()', 'not road_ahead()', 'road_ahead()'])
    const one = question!.act!(example, [null, null, null], { action: 'place', tile: 'left()', space: '1' })
    expect(one).toEqual({ ok: true, value: ['left()', null, null] })
    expect(question!.act!(example, ['left()', null, null], { action: 'place', tile: 'left()', space: '2' })).toEqual({ ok: true, value: ['left()', 'left()', null] })
  })
  it.each([
    ['rover-road-bent', { ...example, roads: [[[0, 0], [1, 1]]] }],
    ['rover-off-road', { ...example, goals: [[5, 5]] }],
    ['rover-closed-nowhere', { ...example, closed: [[[0, 0], [2, 0]]] }],
    ['rover-no-way', { ...example, closed: [[[1, 0], [1, 1]], [[1, 1], [1, 2]]] }],
    ['rover-program-unread', { ...example, code: '___\n___\n___\njump()' }],
    ['rover-holes-differ', { ...example, code: '___\n___' }],
    ['rover-hole-misplaced', { ...example, code: '___ ___ ___' }],
    ['rover-program-misses', { ...example, answers: ['forward()', 'right()', 'forward()'] }],
    ['rover-any-answer', { ...example, code: 'forward()\nleft()\nforward()\n___', answers: ['left()'] }],
  ])('refuses %s', (code, q) => expect(faults(q)).toContain(code))
  it('takes its own example', () => { expect(faults(example)).toEqual([]); expect(faults(loop())).toEqual([]) })
})
