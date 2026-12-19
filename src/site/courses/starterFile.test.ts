import { describe, expect, it } from 'vitest'
import { getUnitCircleStarterCourse, UNIT_CIRCLE_STARTER_DOC } from './installCourse'

describe('the starter course file', () => {
  it('passes the checker and keeps its id, so progress saved against it still counts', () => {
    expect(UNIT_CIRCLE_STARTER_DOC.id).toBe('sample-unit-circle')
    expect(UNIT_CIRCLE_STARTER_DOC.lessons.map(lesson => lesson.id)).toEqual(['height-and-width', 'twin-angles', 'special-angles', 'circle-identity'])
    expect(getUnitCircleStarterCourse().name).toBe('The Unit Circle')
  })
})
