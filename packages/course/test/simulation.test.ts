import { describe, expect, it } from 'vitest'
import { craftProblems } from '../src/craft.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { simulationAt, simulationsAbout, SIMULATIONS, SimulationFigure } from '../src/lesson-types/core/simulation/index.js'
import type { CourseDoc } from '../src/doc.js'

const steps = ['Drag the laser down.']
const refused = (figure: object) => SimulationFigure.safeParse({ type: 'simulation', name: 'bending-light', steps, ...figure }).error?.issues[0]?.message

describe('simulations', () => {
  it('are each in one subject, and each screen of one has its own place', () => {
    const all = Object.values(SIMULATIONS).flatMap(Object.entries)
    expect(new Set(all.map(([name]) => name)).size).toBe(all.length)
    for (const [name, { screens }] of all) expect(new Set(Object.values(screens).map(({ n }) => n)).size, name).toBe(Object.keys(screens).length)
  })
  it('open on the screen that is named, or else the first', () => {
    expect(simulationAt({ name: 'bending-light', screen: 'prisms' })?.screen.n).toBe(2)
    expect(simulationAt({ name: 'bending-light' })?.screen.n).toBe(1)
  })
  it('say what there is when a name or a screen is wrong', () => {
    expect(refused({ name: 'bending-lite' })).toContain('bending-light')
    expect(refused({ screen: 'prism' })).toContain('prisms')
  })
  it('take only what their screen can set and hide, and say what that is', () => {
    expect(refused({ set: { below: 'glass', angle: 60, laser: true }, hide: ['tools'] })).toBeUndefined()
    expect(refused({ set: { under: 'glass' } })).toContain('"below"')
    expect(refused({ set: { below: 'diamond' } })).toContain('"glass"')
    expect(refused({ set: { angle: 90 } })).toContain('0 to 85')
    expect(refused({ hide: ['ruler'] })).toContain('"tools"')
    expect(refused({ name: 'curve-fitting', set: { a: 1 } })).toContain('Leave "set" out')
    expect(refused({ name: 'center-and-variability', set: { data: [3, 4, 4, 16] } })).toContain('1 to 15')
  })
  it('say what to do in a few short steps', () => {
    expect(refused({ steps: undefined })).toBeDefined()
    expect(refused({ steps: Array.from({ length: 5 }, () => 'Drag it.') })).toBeDefined()
    expect(refused({ steps: ['Drag it. '.repeat(20)] })).toBeDefined()
  })
  it('are found by the topic of a course, in its own subject only', () => {
    expect(simulationsAbout('science', 'Refraction and lenses').map(([name]) => name)).toEqual(['bending-light', 'geometric-optics'])
    expect(simulationsAbout('maths', 'Systems of two unknowns').map(([name]) => name)).toEqual(['equality-explorer-two-variables'])
    expect(simulationsAbout('coding', 'Loops and light')).toEqual([])
  })
  it('stand one to a page, over an explanation and never over a question', () => {
    const light = { figure: { type: 'simulation', name: 'bending-light', steps } }
    const read = (before: unknown[]) => ({ id: 'read', kind: 'text', before, input: { body: 'Turn the laser to 60 degrees. In the glass the light bends towards the dashed line.' } })
    const ask = { id: 'ask', kind: 'keypad', before: [light], input: { prompt: 'What is the angle in the glass?', answer: '35' } }
    const faults = (page: unknown) => craftProblems({ lessons: [{ id: 'one', name: 'Light in Glass', pages: [page] }] } as unknown as CourseDoc, courseLessonTypes()).filter(({ code }) => code === 'simulation-place').length
    expect([faults(read([light])), faults(read([light, light])), faults(ask)]).toEqual([0, 1, 1])
  })
})
