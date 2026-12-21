import { describe, expect, it } from 'vitest'
import {
  findLockedLessonViolation,
  getCourseLessonLocks,
  isLessonUnlocked,
  lessonPrerequisite,
  type ProgressionCourse,
} from '../src/progression.js'

const sampleCourse: ProgressionCourse = {
  lessons: [
    { id: 'l1', name: 'First Steps', pages: [{ id: 'p1' }] },
    { id: 'l2', name: 'Second Idea', pages: [{ id: 'p2' }] },
    { id: 'l3', name: 'Empty Divider', pages: [] },
    { id: 'l4', name: 'Final Synthesis', pages: [{ id: 'p4' }] },
  ],
}

describe('shared lesson progression and locking rules', () => {
  it('unlocks lesson 1 by default and locks later lessons until the prior non-empty lesson is finished', () => {
    expect(isLessonUnlocked(sampleCourse, 'l1', [])).toBe(true)
    expect(isLessonUnlocked(sampleCourse, 'l2', [])).toBe(false)
    expect(lessonPrerequisite(sampleCourse, 'l2', [])).toEqual({ id: 'l1', name: 'First Steps', number: 1 })
    expect(isLessonUnlocked(sampleCourse, 'l4', [])).toBe(false)
    expect(lessonPrerequisite(sampleCourse, 'l4', [])).toEqual({ id: 'l2', name: 'Second Idea', number: 2 })

    // Finishing l1 unlocks l2, while l4 still waits for l2 (skipping empty l3).
    expect(isLessonUnlocked(sampleCourse, 'l2', ['l1'])).toBe(true)
    expect(isLessonUnlocked(sampleCourse, 'l4', ['l1'])).toBe(false)
    expect(lessonPrerequisite(sampleCourse, 'l4', ['l1'])).toEqual({ id: 'l2', name: 'Second Idea', number: 2 })

    // Finishing l2 unlocks l4 even though l3 has no pages.
    expect(isLessonUnlocked(sampleCourse, 'l4', ['l1', 'l2'])).toBe(true)
    expect(lessonPrerequisite(sampleCourse, 'l4', ['l1', 'l2'])).toBeNull()
  })

  it('respects freeOrder courses, author preview, and historically completed lessons', () => {
    const freeCourse: ProgressionCourse = { ...sampleCourse, freeOrder: true }
    expect(isLessonUnlocked(freeCourse, 'l4', [])).toBe(true)

    expect(isLessonUnlocked(sampleCourse, 'l4', [], { isAuthor: true })).toBe(true)
    expect(isLessonUnlocked(sampleCourse, 'l4', ['l4'])).toBe(true)
    expect(isLessonUnlocked(sampleCourse, 'l4', [], { alreadyUnlockedIds: ['l4'] })).toBe(true)
    expect(isLessonUnlocked(sampleCourse, 'does-not-exist', [])).toBe(false)
  })

  it('returns complete lock state for every lesson in order', () => {
    const locks = getCourseLessonLocks(sampleCourse, ['l1'])
    expect(locks).toEqual([
      { lessonId: 'l1', number: 1, unlocked: true, completed: true, prerequisite: null },
      { lessonId: 'l2', number: 2, unlocked: true, completed: false, prerequisite: null },
      { lessonId: 'l3', number: 3, unlocked: false, completed: false, prerequisite: { id: 'l2', name: 'Second Idea', number: 2 } },
      { lessonId: 'l4', number: 4, unlocked: false, completed: false, prerequisite: { id: 'l2', name: 'Second Idea', number: 2 } },
    ])
  })

  it('allows sequential offline sync batches while rejecting skipped lessons', () => {
    // Finishing l1 and l2 offline and syncing together succeeds.
    expect(findLockedLessonViolation(sampleCourse, [], ['l1', 'l2'], ['l2'])).toBeNull()
    expect(findLockedLessonViolation(sampleCourse, [], ['l1', 'l2', 'l4'], ['l4'])).toBeNull()

    // Jumping directly to l2 without finishing l1 fails.
    expect(findLockedLessonViolation(sampleCourse, [], ['l2'])).toEqual({
      lessonId: 'l2',
      prerequisite: { id: 'l1', name: 'First Steps', number: 1 },
    })

    // Opening or logging activity on l4 when only l1 is completed fails.
    expect(findLockedLessonViolation(sampleCourse, ['l1'], [], ['l4'])).toEqual({
      lessonId: 'l4',
      prerequisite: { id: 'l2', name: 'Second Idea', number: 2 },
    })

    // Author and freeOrder courses bypass lock checks.
    expect(findLockedLessonViolation(sampleCourse, [], ['l4'], ['l4'], { isAuthor: true })).toBeNull()
    expect(findLockedLessonViolation({ ...sampleCourse, freeOrder: true }, [], ['l4'], ['l4'])).toBeNull()
  })
})
