import { afterEach, describe, expect, it } from 'vitest'
import {
  getSiteCourses,
  installSiteExtension,
  markLeftLibrary,
  resetSiteExtensionsForTest,
  setSamplesEnabledForTest,
} from './index'

afterEach(() => {
  resetSiteExtensionsForTest()
  setSamplesEnabledForTest(null)
})

describe('adding a sample course again', () => {
  it('keeps the progress the Library was already showing', () => {
    setSamplesEnabledForTest(true)
    const before = getSiteCourses({ samples: true }).courses.find(
      course => course.id === 'sample-curves-and-motion',
    )
    expect(before?.progress.completedLessonIds.length).toBeGreaterThan(0)

    markLeftLibrary('sample-curves-and-motion')
    const installed = installSiteExtension({
      id: before!.id,
      kind: 'course',
      name: before!.name,
      subject: before!.subject,
      author: before!.author,
      quietLine: before!.quietLine,
      cover: before!.cover,
      lessons: before!.lessons,
      source: 'sample',
      isSample: true,
    })
    expect(installed.ok).toBe(true)

    const after = getSiteCourses({ samples: true }).courses.find(
      course => course.id === 'sample-curves-and-motion',
    )
    expect(after?.progress.completedLessonIds).toEqual(before!.progress.completedLessonIds)
  })
})