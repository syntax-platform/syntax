import { describe, expect, it } from 'vitest'
import { realCourses, readCourseText } from '../courses/realCourses'
import { getSampleCourses } from '../courses/samples'

describe("Syntax's own course files", () => {
  it('all pass the checker, each with four full lessons', () => {
    const courses = realCourses()
    expect([...courses.keys()].sort()).toEqual([
      'sample-boolean-circuits',
      'sample-charts-that-tell-truth',
      'sample-counting-arrangements',
      'sample-modular-clocks',
      'sample-orbits-and-gravity',
      'sample-patterns-in-sound',
      'sample-sorting-and-order',
      'sample-springs-and-pendulums',
    ])
    for (const course of courses.values()) {
      expect(course.lessons.length).toBeGreaterThanOrEqual(4)
      for (const lesson of course.lessons) expect(lesson.pages.length).toBeGreaterThanOrEqual(7)
      expect(course.colour).toBeTruthy()
    }
  })

  it('give the sample course of the same id its name, colour and pages', () => {
    const circuits = getSampleCourses().find(course => course.id === 'sample-boolean-circuits')!
    expect(circuits.name).toBe('Circuits That Decide')
    expect(circuits.lessons).toHaveLength(4)
    expect(circuits.lessons.every(lesson => (lesson.pages?.length ?? 0) >= 7)).toBe(true)
    expect(circuits.cover.hue).toBe(realCourses().get('sample-boolean-circuits')!.colour)
  })

  it('refuse a broken file with where and what to write', () => {
    const bad = readCourseText(JSON.stringify({ schemaVersion: 1, kind: 'course', id: 'x', name: 'X', lessons: [{ id: 'a', name: 'A', pages: [{ id: 'p', kind: 'choose-one', input: { prompt: 'Q', choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], answer: 'c' } }] }] }))
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.problems.join(' ')).toMatch(/answer/)
    expect(readCourseText('not a course').ok).toBe(false)
  })
})
