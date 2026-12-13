import { describe, expect, it } from 'vitest'
import raw from './sample-data.json'
import { Shelf, emptyShelf, markKey } from './model'
import {
  classesPage, dayWords, hasClasses, joinShelves, leaveClass, liveLine, liveLineWords, nextThings, openingGrade,
  otherCourses, schoolLibrary, standingOf, wall, workOf, type CourseProgressView, type Facts,
} from './rules'
import { readSample, sampleCourseId as idOf } from './sample'

// Every rule is checked against the made-up people of the sample file, on its fixed "today".
const data = readSample(raw)
const { schools, classes, cards } = data
const cardOf = (ref: string) => cards.get(ref)

function personShelf(name: string): { shelf: Shelf; own: Facts['own']; progress: Map<string, CourseProgressView> } {
  const person = data.people.get(name)!
  const progress = new Map<string, CourseProgressView>(
    [...person.progress].map(([id, seen]) => [id, { lessons: seen.lessons, finished: seen.finished, opened: true }]),
  )
  return { shelf: person.shelf, own: person.own, progress }
}

const lessonsOf = (id: string) => [...cards.values()].find(card => idOf(card.ref) === id)?.lessons

function factsFor(progress: Map<string, CourseProgressView>, today = data.today, own: Facts['own'] = []): Facts {
  return {
    today, classes, schools, own,
    known: [...cards.keys()].map(idOf),
    courseOf: ref => (cards.has(ref) ? idOf(ref) : undefined),
    progress: id => progress.get(id) ?? (lessonsOf(id) !== undefined ? { lessons: lessonsOf(id)!, finished: 0, opened: false } : undefined),
    me: 'Maker Three',
  }
}

describe('the tab and Classes', () => {
  it('says Classes once there is a class, past ones included, and Library with none', () => {
    expect(hasClasses(personShelf('ana').shelf)).toBe(true)
    expect(hasClasses(personShelf('ben').shelf)).toBe(false)
    const onlyPast = Shelf.parse({ ...emptyShelf(), classes: [{ id: 'math-8', school: 'example-academy', release: 1, addedAt: 1 }] })
    expect(hasClasses(onlyPast)).toBe(true)
  })

  it('orders Classes: pins first, then schools as added, the past class last and apart', () => {
    const { shelf, progress } = personShelf('ana')
    const page = classesPage(shelf, factsFor(progress))
    expect(page.pinned.map(c => c.id)).toEqual(['math-9'])
    expect(page.schools.map(g => g.school)).toEqual(['example-academy', 'example-tutoring', 'example-coding-club'])
    expect(page.schools[0]!.classes.map(c => c.id)).toEqual(['science-9', 'english-9', 'history-9', 'french-9'])
    expect(page.past.map(c => c.id)).toEqual(['math-8'])
  })

  it('moves a class to Past by itself when its school year ends, and nothing jumps before', () => {
    const { shelf, progress } = personShelf('ana')
    expect(classesPage(shelf, factsFor(progress, '2027-06-24')).past.map(c => c.id)).toEqual(['math-8'])
    expect(classesPage(shelf, factsFor(progress, '2027-06-25')).past.map(c => c.id)).toContain('math-9')
  })
})

describe('who stands behind a class', () => {
  it('is official only from the school entry, never from the class', () => {
    const academy = schools.get('example-academy')!
    expect(standingOf(classes.get('math-9')!, academy, {})).toEqual({ kind: 'official', by: 'Example Academy' })
    expect(standingOf(classes.get('science-9')!, academy, {})).toEqual({ kind: 'community', maker: 'Maker Two' })
    expect(standingOf(classes.get('science-9')!, undefined, { me: 'Maker Two' })).toEqual({ kind: 'yours' })
  })
})

describe('the live line', () => {
  const words = (id: string, today = data.today) => {
    const { shelf, progress } = personShelf('ana')
    const entry = shelf.classes.find(c => c.id === id)!
    return liveLineWords(liveLine(classes.get(id)!, entry, shelf, factsFor(progress, today), cardOf), today)
  }

  it('names the soonest thing due, in day words', () => {
    expect(words('math-9')).toBe('Ask about question 6, Today')
    expect(words('science-9')).toBe('Patterns in Sound, Wednesday')
    // The longest late wins: the person's own question, due Monday, before the worksheet, due Tuesday.
    expect(words('math-9', '2026-12-16')).toBe('Ask about question 6, Was Due Monday')
  })

  it('stops saying Was Due after 14 days', () => {
    expect(words('history-9', '2026-12-14')).toBe('Nothing Due')
  })

  it('says how far a started topic is when nothing is due', () => {
    // Loops and Patterns was due December 16; fifteen days on it is no longer due, and it is started.
    const lessons = ['loops-and-patterns', 'a-ball-that-bounces'].map(n => cards.get([...cards.keys()].find(r => r.includes(n))!)!.lessons)
    expect(words('making-games', '2026-12-31')).toBe(`Your First Game, 1 of ${lessons[0]! + lessons[1]!} Lessons`)
  })

  it('says All Caught Up when everything is done, and No Longer Updated for a stopped class with nothing due', () => {
    const { shelf, progress } = personShelf('ana')
    const doc = classes.get('history-9')!
    for (const w of doc.work) progress.set(idOf(w.ref!), { lessons: 4, finished: 4, opened: true })
    const entry = shelf.classes.find(c => c.id === 'history-9')!
    expect(liveLineWords(liveLine(doc, entry, shelf, factsFor(progress), cardOf), data.today)).toBe('All Caught Up')
    expect(liveLine(doc, { ...entry, state: 'removed' }, shelf, factsFor(progress), cardOf).kind).toBe('no-longer-updated')
  })
})

describe('work and the pocket', () => {
  it('counts a course made for an assignment as done when the assignment is', () => {
    const { shelf, progress } = personShelf('ana')
    const doc = classes.get('math-9')!
    const marked = { ...shelf, marks: { ...shelf.marks, [markKey('math-9', 'circles-circle-worksheet')]: { done: true, at: 2 } } }
    const help = workOf(doc, marked, factsFor(progress)).find(v => v.work.id === 'circles-parts-of-a-circle')!
    expect(help.state).toBe('done')
  })

  it('puts the soonest due first behind the pocket, then started, then waiting', () => {
    const { shelf, progress } = personShelf('ana')
    const three = nextThings(classes.get('math-9')!, shelf, factsFor(progress))
    expect(three.map(v => v.work.title ?? v.work.ref)).toEqual(['Ask about question 6', 'Circle Worksheet', 'course:ph-area-of-a-circle@2'])
  })

  it('shows finished things behind the pocket only when nothing else is left', () => {
    const { shelf, progress } = personShelf('ana')
    const doc = classes.get('english-10')!
    for (const w of doc.work) progress.set(idOf(w.ref!), { lessons: 3, finished: 3, opened: true })
    expect(nextThings(doc, shelf, factsFor(progress)).every(v => v.state === 'done')).toBe(true)
  })
})

describe('your Library', () => {
  it('holds current classes, anything started, anything added; never a helper for one assignment or an unopened past course', () => {
    const { shelf, own, progress } = personShelf('ana')
    const ids = wall(shelf, factsFor(progress, data.today, own)).map(c => c.courseId)
    expect(ids).toContain('sample-modular-clocks')
    expect(ids).toContain('ph-knots-and-loops')
    expect(ids).not.toContain('ph-parts-of-a-circle')
    expect(ids).toContain('ph-angles-in-shapes')
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('names both classes for a course two classes use', () => {
    const { shelf, own, progress } = personShelf('ana')
    const area = wall(shelf, factsFor(progress, data.today, own)).find(c => c.courseId === 'ph-area-of-a-circle')!
    expect(area.classes).toEqual(['math-9', 'math-booster'])
  })

  it('is exactly today’s Library for someone with no class', () => {
    const { shelf, own, progress } = personShelf('ben')
    const cardsNow = wall(shelf, factsFor(progress, data.today, own))
    expect(cardsNow.map(c => c.courseId).sort()).toEqual(['sample-boolean-circuits', 'sample-orbits-and-gravity'])
    expect(otherCourses(cardsNow)).toHaveLength(2)
  })
})

describe('leaving a class', () => {
  it('takes unopened courses, keeps started ones, and keeps a course another class still uses', () => {
    const { shelf, progress } = personShelf('ana')
    const out = leaveClass(shelf, 'science-9', factsFor(progress), 5)
    expect(out.staying.sort()).toEqual(['sample-patterns-in-sound', 'sample-springs-and-pendulums'])
    expect(out.leaving).toContain('ph-phases-of-the-moon')
    expect(out.shelf.classes.find(c => c.id === 'science-9')!.gone).toBe(5)
    expect(hasClasses(out.shelf)).toBe(true)
  })

  it('takes the pin with it, and a joined device does not bring the class back', () => {
    const { shelf, progress } = personShelf('ana')
    const left = leaveClass(shelf, 'math-9', factsFor(progress), 2_000_000_000_000).shelf
    const joined = joinShelves(shelf, left)
    expect(joined.classes.find(c => c.id === 'math-9')!.gone).toBe(2_000_000_000_000)
    expect(classesPage(joined, factsFor(progress)).pinned).toEqual([])
  })
})

describe('a school library', () => {
  it('lists every course its classes use this year once, your grade first', () => {
    const academy = schools.get('example-academy')!
    const list = schoolLibrary(academy, factsFor(new Map()), cardOf)
    const refs = list.map(c => c.card.ref)
    expect(new Set(refs).size).toBe(refs.length)
    expect(refs).not.toContain('course:ph-angles-in-shapes@1')
    const nine = schoolLibrary(academy, factsFor(new Map()), cardOf, '9')
    expect(nine.every(c => c.classes.every(id => classes.get(id)!.grades.includes('9')))).toBe(true)
  })

  it('opens on the one grade of your classes there, else on all grades', () => {
    const { shelf, progress } = personShelf('ana')
    expect(openingGrade(shelf, 'example-academy', factsFor(progress))).toBe('9')
    expect(openingGrade(shelf, 'example-coding-club', factsFor(progress))).toBeUndefined()
    const chosen = { ...shelf, views: { 'school:example-coding-club': { order: 'by-class', hideFinished: false, grade: '10', at: 1 } } }
    expect(openingGrade(chosen, 'example-coding-club', factsFor(progress))).toBe('10')
  })
})

describe('words', () => {
  it('says days as people do', () => {
    expect(dayWords('2026-12-15', '2026-12-14')).toBe('Tomorrow')
    expect(dayWords('2026-12-18', '2026-12-14')).toBe('Friday')
    expect(dayWords('2027-01-03', '2026-12-14')).toBe('January 3')
  })
})
