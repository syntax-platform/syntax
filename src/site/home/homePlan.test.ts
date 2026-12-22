import { describe, expect, it } from 'vitest'
import type { HomeCourseItem } from './homeData'
import { pickNextUp, planHome } from './homePlan'

function course(id: string, over: Partial<HomeCourseItem> = {}): HomeCourseItem {
  return {
    id,
    name: id,
    hue: 'blue',
    art: 'grid' as HomeCourseItem['art'],
    completedLessons: 0,
    totalLessons: 4,
    hasOpenedLesson: false,
    nextLessonId: 'l1',
    nextLessonTitle: 'First',
    nextLessonNumber: 1,
    lastOpenedAt: 0,
    installedAt: 0,
    inLibrary: true,
    ...over,
  }
}

describe('What Home shows', () => {
  const going = (id: string, at: number) => course(id, { hasOpenedLesson: true, completedLessons: 1, lastOpenedAt: at })
  const ids = (p: ReturnType<typeof planHome>) => p.courses.map(c => c.id)

  it('leads with the lesson you were in, then lists the rest from the newest added', () => {
    const p = planHome([course('fresh', { installedAt: 99 }), going('was-in', 10), going('newer', 20)])
    expect(p.lead?.course.id).toBe('newer')
    expect(ids(p)).toEqual(['newer', 'was-in', 'fresh'])
  })

  it('picks the newest lesson added when none was opened, and nothing when all are finished', () => {
    expect(pickNextUp([course('old', { installedAt: 1 }), course('new', { installedAt: 9 })])?.id).toBe('new')
    expect(pickNextUp([course('done', { completedLessons: 4 })])).toBeNull()
  })

  it('tells nothing yet from everything finished', () => {
    expect(planHome([]).state).toBe('empty')
    expect(planHome([course('done', { completedLessons: 4 })]).state).toBe('finished')
  })
})
