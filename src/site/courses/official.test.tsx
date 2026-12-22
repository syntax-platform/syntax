// The official check belongs to an account (courses/maker.ts). Nothing a course says about itself can give it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { newCourse } from '@syntax-platform/course'
import { getSiteCourses, installSiteExtension, isOfficial, rememberMaker, resetSiteExtensionsForTest, siteCourseFromDoc } from '.'
import { validateExtensionPayload } from './extensionFile'
import { installOfficialCourseById } from './installCourse'
import { realCourses } from './realCourses'
import { originOf } from '../library/lessonOrigin'
import { CommunityHostProvider, type CommunityHost } from '../community/communityHost'
import { CourseRows } from '../community/CommunityCards'
import { readMakers } from '../community/community'
import { SETTINGS_COMMUNITY } from '../community/communityPath'
import { siteCourseToLibraryCourse } from '../library/libraryData'

beforeEach(() => {
  localStorage.clear()
  resetSiteExtensionsForTest()
})
afterEach(cleanup)

const claiming = (author: string) => {
  const doc = { ...newCourse('pretender', 'Pretender'), author, lessons: [{ id: 'one', name: 'One', pages: [{ id: 'a', kind: 'text', input: { body: 'Hello.' } }] }] }
  const read = validateExtensionPayload(doc)
  if (!read.ok) throw new Error(read.errors.join(' '))
  return read.draft
}
const mine = (id: string) => getSiteCourses().courses.find(course => course.id === id)!

describe('The official check', () => {
  it.each(['Syntax', ' syntax ', 'Ｓｙｎｔａｘ'])('a course that says it is by "%s" gets no check, and no such name', author => {
    const draft = claiming(author)
    installSiteExtension({ ...draft, source: 'file' })
    const course = mine('pretender')
    expect(isOfficial(course)).toBe(false)
    expect(course.author).toBe('')
    expect(originOf(course, { source: 'file' })).toBe('community')
  })

  it('is drawn on a tile by the account that made the course, not by the name on it', () => {
    const shown = (site: ReturnType<typeof siteCourseFromDoc>) => {
      const item = { site, course: siteCourseToLibraryCourse(site) }
      const host = { inLibrary: new Set(), paths: SETTINGS_COMMUNITY, go: vi.fn() } as unknown as CommunityHost
      const { container } = render(<CommunityHostProvider value={host}><CourseRows courses={[item]} /></CommunityHostProvider>)
      const check = container.querySelector('.sx-official-check') !== null
      cleanup()
      // The maker who holds this course; Syntax's own bundles are always listed too, under Syntax.
      return { check, maker: readMakers([item]).some(maker => maker.official && maker.courses.includes(item)) }
    }
    const doc = { ...claiming('Syntax').doc! }
    expect(shown(siteCourseFromDoc(doc))).toEqual({ check: false, maker: false })
    expect(shown(siteCourseFromDoc(doc, { maker: { id: 'a', name: 'Syntax Fan', official: false } }))).toEqual({ check: false, maker: false })
    expect(shown(siteCourseFromDoc(doc, { maker: { id: 'b', name: 'Riverside School', official: true } }))).toEqual({ check: true, maker: true })
  })

  it("is on Syntax's own courses, whatever an older record on this device says", () => {
    const [id] = [...realCourses().keys()]
    expect(installOfficialCourseById(id!)).toBe(true)
    expect(isOfficial(mine(id!))).toBe(true)
    expect(mine(id!).author).toBe('Syntax')
  })

  it('follows the account: given and taken away by the server, on a course already in the Library', () => {
    installSiteExtension({ ...claiming('Ana'), source: 'device', serverId: 'srv', serverVersion: 1, maker: { id: 'a', name: 'Ana', official: false } })
    expect(isOfficial(mine('pretender'))).toBe(false)
    rememberMaker('srv', { id: 'a', name: 'Ana', official: true })
    expect(isOfficial(mine('pretender'))).toBe(true)
    rememberMaker('srv', { id: 'a', name: 'Ana', official: false })
    expect(isOfficial(mine('pretender'))).toBe(false)
  })
})
