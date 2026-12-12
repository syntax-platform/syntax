import { afterEach, expect, it, vi } from 'vitest'
import { getSiteCourses, installSiteExtension, markCourseLessonFinished, readCourseProgress, SITE_EXTENSIONS_STORAGE_KEY, SITE_PROGRESS_STORAGE_KEY } from '../courses'

afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })

it('keeps unreadable courses aside and lets Add work again', () => {
  localStorage.setItem(SITE_EXTENSIONS_STORAGE_KEY, '{')
  expect(installSiteExtension({ id: 'rain', name: 'Rain', kind: 'course' }).ok).toBe(true)
  expect(localStorage.getItem(SITE_EXTENSIONS_STORAGE_KEY + '.unreadable')).toBe('{')
})

it('keeps every unreadable list, not only the latest', () => {
  for (const raw of ['{', '[']) {
    localStorage.setItem(SITE_EXTENSIONS_STORAGE_KEY, raw)
    getSiteCourses({ samples: false })
  }
  expect(localStorage.getItem(SITE_EXTENSIONS_STORAGE_KEY + '.unreadable')).toBe('{')
  expect(localStorage.getItem(SITE_EXTENSIONS_STORAGE_KEY + '.unreadable.2')).toBe('[')
})

it('leaves an unreadable list where it is when there is no room to keep a copy', () => {
  localStorage.setItem(SITE_EXTENSIONS_STORAGE_KEY, '{')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error('full') })
  expect(installSiteExtension({ id: 'rain', name: 'Rain', kind: 'course' }).ok).toBe(false)
  expect(localStorage.getItem(SITE_EXTENSIONS_STORAGE_KEY)).toBe('{')
})

it('keeps unreadable progress aside and saves the finish', () => {
  localStorage.setItem(SITE_PROGRESS_STORAGE_KEY, '{')
  markCourseLessonFinished('rain', 'start', 1)
  expect(localStorage.getItem(SITE_PROGRESS_STORAGE_KEY + '.unreadable')).toBe('{')
  expect(readCourseProgress('rain').completedLessonIds).toEqual(['start'])
})

it('keeps a damaged course from taking down the rest of the Library', () => {
  const saved = installSiteExtension({ id: 'rain', name: 'Rain', kind: 'course' })
  if (!saved.ok) throw Error(saved.error)
  const broken = { ...saved.record, id: 'snow', doc: { lessons: null } }
  localStorage.setItem(SITE_EXTENSIONS_STORAGE_KEY, JSON.stringify([broken, saved.record]))
  expect(getSiteCourses({ samples: false }).courses.map(item => item.id)).toEqual(['rain'])
  installSiteExtension({ id: 'ice', name: 'Ice', kind: 'course' })
  expect(JSON.parse(localStorage.getItem(SITE_EXTENSIONS_STORAGE_KEY)!)).toContainEqual(broken)
})
