import { beforeEach, describe, expect, it } from 'vitest'
import {
  findInstalledCourseById,
  findInstalledCourseByServerId,
  readInstalledCourseIds,
  readInstalledCourseRecords,
  readInstalledToolRecords,
  readOfficialInstalledCourseRecords,
  recordToSiteCourse,
  removeInstalledCourse,
  resetSiteExtensionsForTest,
  resolveCourseDocument,
  setInstalledCourseEnabled,
  upsertInstalledCourse,
  upsertInstalledTool,
} from './index'
import { realCourses } from './realCourses'

describe('course and extension storage boundary selectors', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
  })

  it('separates course records from tool records cleanly', () => {
    const courseRes = upsertInstalledCourse({
      id: 'my-course',
      name: 'My Course',
      serverId: 'srv-42',
      lessons: [{ id: 'l1', name: 'Intro' }],
    })
    const toolRes = upsertInstalledTool({
      id: 'my-tool',
      name: 'My Tool',
    })
    expect(courseRes.ok).toBe(true)
    expect(toolRes.ok).toBe(true)

    expect(readInstalledCourseRecords().map(r => r.id)).toEqual(['my-course'])
    expect(readInstalledToolRecords().map(r => r.id)).toEqual(['my-tool'])
    expect(readInstalledCourseIds()).toEqual(new Set(['my-course']))
    expect(findInstalledCourseById('my-course')?.name).toBe('My Course')
    expect(findInstalledCourseById('my-tool')).toBeUndefined()
    expect(findInstalledCourseByServerId('srv-42')?.id).toBe('my-course')
  })

  it('resolves official course documents explicitly from bundled files over stale records', () => {
    const official = realCourses().get('sample-boolean-circuits')!
    const res = upsertInstalledCourse({
      id: official.id,
      name: 'Stale Local Name',
      doc: { ...official, name: 'Stale Local Name' },
      isSample: false,
      source: 'device',
    })
    expect(res.ok).toBe(true)
    if (!res.ok) return

    const resolved = resolveCourseDocument(res.record)
    expect(resolved.isOfficial).toBe(true)
    expect(resolved.doc.name).toBe(official.name)

    const siteCourse = recordToSiteCourse(res.record)
    expect(siteCourse.name).toBe(official.name)
    expect(siteCourse.origin).toBe('builtin')
    expect(siteCourse.isSample).toBe(true)
  })

  it('supports single-writer enable, disable, official listing, and removal', () => {
    const official = realCourses().get('sample-boolean-circuits')!
    upsertInstalledCourse({
      id: official.id,
      name: official.name,
      doc: official,
      isSample: true,
      source: 'sample',
    })
    expect(readOfficialInstalledCourseRecords().map(r => r.id)).toEqual([official.id])

    expect(setInstalledCourseEnabled(official.id, false)).toBe(true)
    expect(findInstalledCourseById(official.id)?.enabled).toBe(false)

    expect(removeInstalledCourse(official.id)).toBe(true)
    expect(findInstalledCourseById(official.id)).toBeUndefined()
    expect(readOfficialInstalledCourseRecords()).toEqual([])
  })
})
