import { describe, expect, it } from 'vitest'
import { messageWriter } from '../create/message'
import type { Ask } from '../create/contract'
import { linesFromPlot } from '../create/message/plotLines'
import { realCourses } from '../courses/realCourses'
import { plotInput } from '@syntax-platform/course'

const ask: Ask = { words: 'how slopes work', who: 'me', length: 'ten-minutes' } as Ask

const answer = (plot: string) => `course: Slopes
lesson: Lines Through Points
choose: Which line is steeper?
- Rise 2, run 1
- Rise 1, run 2
answer: Rise 2, run 1
why: More rise for each step run.

${plot}

choose: A line has slope 0. What does it look like?
- Flat
- Straight up
answer: Flat
why: No rise at all.
`

describe('plot pages in a pasted answer', () => {
  it('the message shows the plot shape and when to use it', () => {
    const message = messageWriter.first(ask)
    expect(message).toContain('plot: Move the sliders so the line passes through the point (2, 3).')
    expect(message).toContain('slider: m | Slope m | -3 to 3 | step 0.5 | start 0')
    expect(message).toMatch(/use one or two plot pages/)
  })

  it('reads a plot page an AI wrote into a page the learner can play', () => {
    const read = messageWriter.read(
      answer(`plot: Move the sliders so the line goes through (2, 3).
curve: y = m*x + b
slider: m | Slope m | -3 to 3 | step 0.5 | start 0
slider: b | Start b | -4 to 4 | step 1 | start 0
point: P | (2, 3) | fixed
goal: f(2) = 3
say: The line goes through (2, 3).
why: At x = 2 the line is at 2m + b.`),
    )
    expect(read.ok).toBe(true)
    if (!read.ok) return
    const page = read.course.lessons[0]!.pages.find(item => item.kind === 'plot')!
    expect(page).toBeTruthy()
    const input = page.input as any
    expect(input.curves[0]).toMatchObject({ name: 'f', formula: 'm*x + b' })
    expect(input.sliders.map((slider: any) => slider.name)).toEqual(['m', 'b'])
    expect(input.points[0]).toMatchObject({ name: 'P', x: 2, y: 3, drag: 'none' })
    expect(input.goal.all[0]).toMatchObject({ value: 'f(2)', equals: 3 })
    expect(read.left).toBeUndefined()
  })

  it('reads x and y ranges and a draggable point', () => {
    const read = messageWriter.read(
      answer(`plot: Drag A to the lowest point of the curve.
x: -4 to 6
curve: g = (x - 1)^2 - 2
point: A | -3, 3
goal: A.x = 1
goal: A.y = -2
why: A square is never below zero.`),
    )
    expect(read.ok).toBe(true)
    if (!read.ok) return
    const input = read.course.lessons[0]!.pages.find(item => item.kind === 'plot')!.input as any
    expect(input.x).toEqual({ min: -4, max: 6 })
    expect(input.points[0].drag).toBe('both')
    expect(input.goal.all).toHaveLength(2)
  })

  it('leaves out a plot no setting can solve, and writes a message that asks for it again', () => {
    const read = messageWriter.read(
      answer(`plot: Make the line reach 40 at x = 2.
curve: f = m*x + b
slider: m | Slope m | -3 to 3 | step 0.5 | start 0
slider: b | Start b | -4 to 4 | step 1 | start 0
goal: f(2) = 40
why: Too high.`),
    )
    expect(read.ok).toBe(true)
    if (!read.ok) return
    expect(read.course.lessons[0]!.pages.some(item => item.kind === 'plot')).toBe(false)
    expect(read.left).toHaveLength(1)
    expect(read.left![0]!.why).toMatch(/No setting of the sliders and points meets the goal/)
    expect(read.fixMessage).toContain('"Make the line reach 40 at x = 2."')
    expect(read.fixMessage).toContain('Send only those pages again')
  })
  it('leaves out a plot whose curve uses a name that is not a slider, saying which', () => {
    const read = messageWriter.read(
      answer(`plot: Move it.
curve: y = m*x + b
slider: m | Slope m | -3 to 3 | step 0.5 | start 0
goal: f(2) = 3
why: x.`),
    )
    expect(read.ok).toBe(true)
    if (!read.ok) return
    expect(read.left![0]!.why).toMatch(/"b" is not a slider/)
  })

  it('reads what each axis measures', () => {
    const read = messageWriter.read(
      answer(`plot: Stretch the spring until it pulls back with 6 N.
x: 0 to 7 | Stretch in cm
y: 0 to 14 | Pull in N
curve: f = 2x
slider: s | Stretch in cm | 0 to 6 | step 0.5 | start 0
goal: f(s) = 6
why: Two N for each cm.`),
    )
    expect(read.ok).toBe(true)
    if (!read.ok) return
    const input = read.course.lessons[0]!.pages.find(item => item.kind === 'plot')!.input as any
    expect(input.x).toEqual({ min: 0, max: 7, label: 'Stretch in cm' })
    expect(input.y).toEqual({ min: 0, max: 14, label: 'Pull in N' })
  })

  it("writes every plot page of Syntax's courses as lines, and reads back the same page", () => {
    let count = 0
    for (const course of realCourses().values()) {
      for (const lesson of course.lessons) {
        for (const page of lesson.pages.filter(item => item.kind === 'plot')) {
          const lines = linesFromPlot(page.input as Record<string, unknown>).join('\n')
          const read = messageWriter.read(answer(lines))
          expect(read.ok, `${course.id} ${page.id}`).toBe(true)
          if (!read.ok) return
          expect(read.left, `${course.id} ${page.id}`).toBeUndefined()
          const back = read.course.lessons[0]!.pages.find(item => item.kind === 'plot')!.input
          expect(plotInput.parse(back), `${course.id} ${page.id}`).toEqual(plotInput.parse(page.input))
          count += 1
        }
      }
    }
    expect(count).toBeGreaterThan(20)
  })
})
