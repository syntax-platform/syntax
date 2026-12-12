import { afterEach, expect, it, vi } from 'vitest'
import { getSiteCourses, installSiteExtension, markCourseLessonFinished, SITE_EXTENSIONS_STORAGE_KEY, SITE_PROGRESS_STORAGE_KEY } from '../courses'

afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })

it('leaves unreadable courses intact on Add', () => {
  localStorage.setItem(SITE_EXTENSIONS_STORAGE_KEY, '{')
  expect(installSiteExtension({ id: 'rain', name: 'Rain', kind: 'course' }).ok).toBe(false)
  expect(localStorage.getItem(SITE_EXTENSIONS_STORAGE_KEY)).toBe('{')
})

it('leaves unreadable progress intact on finish', () => {
  localStorage.setItem(SITE_PROGRESS_STORAGE_KEY, '{')
  markCourseLessonFinished('rain', 'start', 1)
  expect(localStorage.getItem(SITE_PROGRESS_STORAGE_KEY)).toBe('{')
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
