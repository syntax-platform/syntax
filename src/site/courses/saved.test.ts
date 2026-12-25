import { beforeEach, describe, expect, it } from 'vitest'
import {
  findSavedCourse,
  findSavedCourseByServerId,
  savedCourseIds,
  readSavedCourses,
  savedToSiteCourse,
  removeCourse,
  resetSiteExtensionsForTest,
  setCourseEnabled,
  saveCourse,
  SAVED_COURSES_KEY,
} from './index'
import { officialLibraryIds } from './account'
import { realCourses } from './realCourses'

describe('the courses saved on this device', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
  })

  it('keeps a tool saved by an older Syntax and never shows it as a course', () => {
    const tool = { id: 'my-tool', kind: 'tool', name: 'My Tool', subject: null, author: '', quietLine: 'Workspace tool.', enabled: true, installedAt: 1, source: 'device', isSample: false }
    localStorage.setItem(SAVED_COURSES_KEY, JSON.stringify([tool]))
    const courseRes = saveCourse({
      id: 'my-course',
      name: 'My Course',
      serverId: 'srv-42',
      lessons: [{ id: 'l1', name: 'Intro' }],
    })
    expect(courseRes.ok).toBe(true)

    expect(readSavedCourses().map(r => r.id)).toEqual(['my-course'])
    expect(savedCourseIds()).toEqual(new Set(['my-course']))
    expect(findSavedCourse('my-course')?.name).toBe('My Course')
    expect(findSavedCourse('my-tool')).toBeUndefined()
    expect(JSON.parse(localStorage.getItem(SAVED_COURSES_KEY)!)).toContainEqual(tool)
    expect(findSavedCourseByServerId('srv-42')?.id).toBe('my-course')
  })

  it('resolves official course documents explicitly from bundled files over stale records', () => {
    const official = realCourses().get('sample-boolean-circuits')!
    const res = saveCourse({
      id: official.id,
      name: 'Stale Local Name',
      doc: { ...official, name: 'Stale Local Name' },
      isSample: false,
      source: 'device',
    })
    expect(res.ok).toBe(true)
    if (!res.ok) return

    const siteCourse = savedToSiteCourse(res.record)
    expect(siteCourse.name).toBe(official.name)
    expect(siteCourse.origin).toBe('builtin')
    expect(siteCourse.isSample).toBe(true)
  })

  it('supports single-writer enable, disable, official listing, and removal', () => {
    const official = realCourses().get('sample-boolean-circuits')!
    saveCourse({
      id: official.id,
      name: official.name,
      doc: official,
      isSample: true,
      source: 'sample',
    })
    expect(officialLibraryIds()).toEqual([official.id])

    expect(setCourseEnabled(official.id, false)).toBe(true)
    expect(findSavedCourse(official.id)?.enabled).toBe(false)

    expect(removeCourse(official.id)).toBe(true)
    expect(findSavedCourse(official.id)).toBeUndefined()
    expect(officialLibraryIds()).toEqual([])
  })
})
