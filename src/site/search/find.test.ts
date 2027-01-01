import { describe, expect, it } from 'vitest'
import type { SiteCourse } from '../courses'
import { coursesFromSyntax } from '../courses/published'
import { atHand, courseHas, find, type Find } from './find'

const all = coursesFromSyntax()
const course = (id: string) => all.find(item => item.id === id)!
const others: Array<Extract<Find, { kind: 'place' | 'do' }> & { also?: string }> = [
  { kind: 'place', id: 'settings', title: 'Settings', path: '/settings' },
  { kind: 'do', id: 'dark', title: 'Dark Mode', also: 'night theme' },
]
const search = (query: string, courses: readonly SiteCourse[] = []) => find(query, { courses, available: all, others })
const titles = (query: string, courses?: readonly SiteCourse[]) => search(query, courses).flatMap(group => group.finds.map(item => item.title))

describe('Finding things in Syntax', () => {
  it('finds a lesson by its name, and by a word that is only on its pages', () => {
    const modular = course('sample-modular-clocks')
    const lesson = modular.lessons[0]!
    expect(titles(lesson.name)[0]).toBe(lesson.name)
    const word = JSON.stringify(lesson.pages).match(/\b[a-z]{9,}\b/g)!.find(text => courseHas(modular, text) && !lesson.name.toLowerCase().includes(text))!
    expect(search(word).find(group => group.id === 'lessons')!.finds.some(item => item.kind !== 'place' && item.kind !== 'do' && item.course.id === modular.id)).toBe(true)
  })

  it('leads to the lesson in a course you have, and to where it can be added in one you do not', () => {
    const own = { ...course('sample-unit-circle'), enabled: true }
    const lesson = own.lessons[0]!
    const pathFor = (courses: readonly SiteCourse[]) => search(lesson.name, courses).flatMap(group => group.finds).find(item => item.id === `lesson:${own.id}:${lesson.id}`)
    expect(pathFor([own])).toMatchObject({ added: true, path: `/course/${own.id}/lesson/${lesson.id}` })
    expect(pathFor([])).toMatchObject({ added: false, path: `/get/course/${own.id}` })
  })

  it('finds a published course by its name, and never by a lesson it has not read', () => {
    const other = { ...course('sample-unit-circle'), id: 'published-one', name: 'Tide Tables' }
    const groups = find('tide', { courses: [], available: all, published: [other], others })
    expect(groups.flatMap(group => group.finds)).toMatchObject([{ kind: 'course', path: '/get/course/published-one' }])
    // Once added it is kept under its own id, and is not offered again.
    expect(find('tide', { courses: [{ ...other, id: 'tide-tables' }], available: [], published: [other], others }).map(group => group.id)).toEqual(['courses'])
    expect(find(other.lessons[0]!.name, { courses: [], available: [], published: [other], others }).some(group => group.id === 'lessons')).toBe(false)
  })

  it('opens the course and not a lesson that is still locked', () => {
    const own = all.find(item => item.lessons.length > 1)!
    const [first, second] = own.lessons
    const locked: SiteCourse = { ...own, enabled: true, progress: { ...own.progress, completedLessonIds: [] }, lessons: [first!, second!] }
    const found = search(second!.name, [locked]).flatMap(group => group.finds).find(item => item.id === `lesson:${own.id}:${second!.id}`)
    expect(found).toMatchObject({ path: `/library?course=${own.id}` })
  })

  it('puts a thing by its very name first, knows other words for it, and says nothing for nonsense', () => {
    expect(search('settings')[0]!.id).toBe('places')
    expect(titles('night')).toContain('Dark Mode')
    expect(search('zzqx')).toEqual([])
    expect(search('   ')).toEqual([])
  })

  it('takes every word typed, in any order, and never an id or a setting of a component', () => {
    const own = course('sample-orbits-and-gravity')
    expect(courseHas(own, 'gravity orbits')).toBe(true)
    expect(courseHas(own, 'gravity zzqx')).toBe(false)
    expect(courseHas(own, '"Orbits", and - (gravity!')).toBe(true)
    expect(courseHas(own, own.lessons[0]!.pages![0]!.id)).toBe(false)
  })

  it('offers the lesson to go on with before anything is typed, and never a finished course', () => {
    const played = (id: string, at: number, done = false): SiteCourse => {
      const it = course(id)
      return { ...it, enabled: true, progress: { ...it.progress, lastPlayedAt: at, completedLessonIds: done ? it.lessons.map(lesson => lesson.id) : [] } }
    }
    const next = (it: SiteCourse) => ({ lessonId: it.lessons[0]!.id, lessonNumber: 1 })
    const { goOn, recent } = atHand([played('sample-unit-circle', 1), played('sample-modular-clocks', 3, true), played('sample-orbits-and-gravity', 2)], next)
    expect(goOn).toMatchObject({ kind: 'lesson', course: { id: 'sample-orbits-and-gravity' } })
    expect(recent.map(item => item.id)).toEqual(['course:sample-modular-clocks', 'course:sample-unit-circle'])
    expect(atHand([], next)).toEqual({ goOn: null, recent: [] })
  })
})
