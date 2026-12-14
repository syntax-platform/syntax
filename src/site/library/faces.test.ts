import { describe, expect, it, vi } from 'vitest'
import raw from './shelf/sample-data.json'
import { readSample } from './shelf/sample'
import { sampleBase, courseState, type LibraryData } from './shelfData'
import { classFace, classesView, libraryCourses, schoolView, wallOf, wallView, type WallOptions } from './faces'
import { faceOf, facePath, secondTab, type Face } from './place'
import { classesLayout, pocketCardPose, sizesFor, wallLayout, type Rect } from './layout'
import { EASE_OUT, Flight, THROWN, ease } from './flight'

// The second tab's parts, checked on the made-up people of the sample file (Ana has classes, Ben has none).
const sample = readSample(raw)

function dataFor(person: string): LibraryData {
  return {
    ...sampleBase(sample, person, []),
    shelf: sample.people.get(person)!.shelf,
    save: () => true,
    ready: true,
    demo: null,
  }
}

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

describe('the four faces and their addresses', () => {
  it('reads each face from its address and writes the same address back', () => {
    const faces: Face[] = [
      { kind: 'classes' },
      { kind: 'library' },
      { kind: 'school', school: 'example-academy' },
      { kind: 'class', class: 'math-9' },
    ]
    for (const face of faces) expect(faceOf(facePath(face))).toEqual(face)
    expect(faceOf('/library/?show=finished')).toEqual({ kind: 'library' })
  })

  it('is not the second tab for anything else', () => {
    for (const path of ['/', '/home', '/classes/Math 9', '/classes/a/b', '/library/../x', '/libraryx']) {
      expect(faceOf(path)).toBeNull()
    }
  })

  it('names the tab Classes once there is a class, and Library before', () => {
    expect(secondTab(true)).toEqual({ label: 'Classes', path: '/classes' })
    expect(secondTab(false)).toEqual({ label: 'Library', path: '/library' })
  })
})

describe('where things stand', () => {
  it('fits more columns on a wide desk and two on a phone', () => {
    const desk = sizesFor(1200, 1440, 900)
    const phone = sizesFor(358, 390, 844)
    expect(desk.phone).toBe(false)
    expect(desk.cardColumns).toBeGreaterThan(4)
    expect(phone.phone).toBe(true)
    expect(phone.cardColumns).toBe(2)
    expect(phone.pocketColumns).toBe(2)
    // Every column fills the width exactly.
    for (const s of [desk, phone]) {
      expect(s.cardColumns * s.cardW + (s.cardColumns - 1) * s.cardGapX).toBeCloseTo(s === desk ? 1200 : 358)
    }
  })

  it('lays the wall out evenly, with the pile in the next free place', () => {
    const sizes = sizesFor(1000, 1440, 900)
    const ids = Array.from({ length: 13 }, (_, i) => `c${i}`)
    const layout = wallLayout(ids, sizes, true)
    const rects = [...layout.cards.values(), layout.pile!]
    for (let i = 0; i < rects.length; i += 1) for (let j = i + 1; j < rects.length; j += 1) expect(overlap(rects[i]!, rects[j]!)).toBe(false)
    expect(layout.pile!.x).toBe((13 % sizes.cardColumns) * (sizes.cardW + sizes.cardGapX))
    expect(wallLayout([], sizes, false).height).toBe(0)
  })

  it('starts the next group of pockets on the same row, with its heading over its first pocket', () => {
    const sizes = sizesFor(1200, 1440, 900)
    const layout = classesLayout(
      [
        { key: 'a', heading: 'A', pockets: ['a1'] },
        { key: 'b', heading: 'B', pockets: ['b1', 'b2'] },
        { key: 'other', heading: null, pockets: ['other'] },
      ],
      sizes,
    )
    expect(layout.pockets.get('b1')!.y).toBe(layout.pockets.get('a1')!.y)
    expect(layout.headings.get('b')!.x).toBe(layout.pockets.get('b1')!.x)
    expect(layout.headings.has('other')).toBe(false)
  })

  it('centres a fan of fewer than three, and hides the rest inside the pocket', () => {
    const sizes = sizesFor(1200, 1440, 900)
    const pocket = { x: 100, y: 0, w: 260, h: 220 }
    const one = pocketCardPose(pocket, 0, 1, sizes)
    expect(one.x + (sizes.cardW * one.scale) / 2).toBeCloseTo(pocket.x + pocket.w / 2)
    expect(one.rotate).toBe(0)
    const third = pocketCardPose(pocket, 2, 3, sizes)
    expect(third.opacity).toBe(1)
    expect(pocketCardPose(pocket, 3, 5, sizes).opacity).toBe(0)
  })
})

describe('the flight', () => {
  it('eases from 0 to 1 and never goes back', () => {
    for (const curve of [THROWN, EASE_OUT]) {
      expect(ease(curve, 0)).toBe(0)
      expect(ease(curve, 1)).toBe(1)
      let last = 0
      for (let t = 0.05; t < 1; t += 0.05) {
        const value = ease(curve, t)
        expect(value).toBeGreaterThanOrEqual(last)
        last = value
      }
    }
  })

  it('knows where a flying card is without reading the page, so a second press starts from there', () => {
    let now = 0
    const flight = new Flight(() => now)
    const animate = vi.fn(() => ({ cancel: vi.fn(), onfinish: null }) as unknown as Animation)
    const el = { style: {} as CSSStyleDeclaration, animate } as unknown as HTMLElement
    const size = { w: 200, h: 220 }
    const home = { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }
    const away = { x: 400, y: 200, scale: 1, rotate: 0, opacity: 1 }
    flight.move('a', el, size, home, { fly: false })
    expect(animate).not.toHaveBeenCalled()
    flight.move('a', el, size, away, { fly: true, duration: 400, curve: [0, 0, 1, 1] })
    expect(animate).toHaveBeenCalledOnce()
    now = 200
    expect(flight.poseAt('a')!.x).toBeCloseTo(200, 0)
    expect(flight.isMoving()).toBe(true)
    now = 400
    expect(flight.poseAt('a')).toEqual(away)
    expect(flight.isMoving()).toBe(false)
  })

  it('still places every card in a browser that cannot animate', () => {
    const flight = new Flight(() => 0)
    const el = { style: {} as CSSStyleDeclaration } as unknown as HTMLElement
    flight.move('a', el, { w: 10, h: 10 }, { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }, { fly: false })
    flight.move('a', el, { w: 10, h: 10 }, { x: 50, y: 0, scale: 1, rotate: 0, opacity: 1 }, { fly: true })
    expect(el.style.transform).toContain('translate3d(50.00px')
  })
})

describe('Classes', () => {
  it('puts every card of the wall in exactly one pocket', () => {
    const data = dataFor('ana')
    const cards = wallOf(data)
    const view = classesView(data, cards)
    for (const card of cards) expect(view.homes.has(card.courseId)).toBe(true)
    const all = [...view.pockets.values()].flatMap(pocket => pocket.cards)
    expect(new Set(all).size).toBe(all.length)
  })

  it('shows pinned first, then the schools, and Past Classes apart', () => {
    const view = classesView(dataFor('ana'), wallOf(dataFor('ana')))
    expect(view.groups[0]!.key).toBe('pinned')
    expect(view.groups.slice(1, 4).map(group => group.key)).toEqual([
      'school:example-academy',
      'school:example-tutoring',
      'school:example-coding-club',
    ])
    expect(view.past?.pockets).toEqual(['math-8'])
    expect(view.pockets.get('math-8')!.past).toBe(true)
  })

  it('has only Other Courses for someone with no class', () => {
    const data = dataFor('ben')
    const view = classesView(data, wallOf(data))
    expect(view.groups.map(group => group.key)).toEqual(['other'])
    expect(view.past).toBeNull()
  })
})

describe('Your Library', () => {
  const options: WallOptions = { state: 'all', subject: null, query: '', order: 'added', hideFinished: false }

  it('offers only the progress words that narrow something', () => {
    const data = dataFor('ana')
    const courses = libraryCourses(data, wallOf(data))
    const view = wallView(courses, options)
    const states = new Set(courses.map(courseState))
    expect(view.strip.slice(1).every(state => state !== 'all' && states.has(state))).toBe(true)
    expect(view.ids.length).toBe(courses.length)
    const one = wallView(courses.slice(0, 1), options)
    expect(one.strip).toEqual([])
  })

  it('gathers finished courses into the pile only under All', () => {
    const data = dataFor('ana')
    const courses = libraryCourses(data, wallOf(data))
    const finished = courses.filter(course => courseState(course) === 'finished').map(course => course.id)
    expect(finished.length).toBeGreaterThan(0)
    const piled = wallView(courses, { ...options, hideFinished: true })
    expect(piled.pile.sort()).toEqual([...finished].sort())
    expect(piled.ids.some(id => finished.includes(id))).toBe(false)
    const underFinished = wallView(courses, { ...options, hideFinished: true, state: 'finished' })
    expect(underFinished.pile).toEqual([])
  })

  it('falls back to All when a word in the address has nothing to show', () => {
    const data = dataFor('ana')
    const courses = libraryCourses(data, wallOf(data)).filter(course => courseState(course) !== 'finished')
    const view = wallView(courses, { ...options, state: 'finished' })
    expect(view.ids.length).toBe(courses.length)
  })
})

describe('a school and a class', () => {
  it("lists the school's courses by class, and narrows them by grade", () => {
    const data = dataFor('ana')
    const all = schoolView(data, 'example-academy', null)!
    expect(all.courses.length).toBeGreaterThan(0)
    expect(all.sections.flatMap(section => section.ids).sort()).toEqual(all.courses.map(course => course.id).sort())
    const grade = all.grades[0]
    if (grade) expect(schoolView(data, 'example-academy', grade)!.courses.length).toBeLessThanOrEqual(all.courses.length)
    expect(schoolView(data, 'no-such-school', null)).toBeNull()
  })

  it('opens a class with the topic holding the next thing first', () => {
    const data = dataFor('ana')
    const onWall = new Set(wallOf(data).map(card => card.courseId))
    const face = classFace(data, 'math-9', onWall)!
    expect(face.topics.length).toBeGreaterThan(0)
    const pocket = classesView(data, wallOf(data)).pockets.get('math-9')!
    expect(face.topics[0]!.ids).toContain(pocket.cards[0])
    expect(classFace(data, 'no-such-class', onWall)).toBeNull()
  })
})

describe('the tall card', () => {
  it('sizes a desk card 170 by 238 and a phone card 173 by 242, the picture down to the middle line', () => {
    const desk = sizesFor(1100, 1440, 900)
    expect([desk.cardColumns, Math.round(desk.cardW), desk.cardH, desk.pictureH]).toEqual([6, 170, 238, 113])
    const phone = sizesFor(358, 390, 844)
    expect([Math.round(phone.cardW), phone.cardH]).toEqual([173, 242])
    expect(sizesFor(900, 1024, 768).cardColumns).toBe(5)
    expect(sizesFor(700, 800, 768).cardColumns).toBe(4)
  })

  it('stands deep in its pocket: half the pocket wide, only its top 38% above the lip', () => {
    const sizes = sizesFor(1100, 1440, 900)
    const pocket = { x: 0, y: 0, w: 260, h: 236 }
    const middle = pocketCardPose(pocket, 1, 3, sizes)
    expect(sizes.cardW * middle.scale).toBeCloseTo(130)
    const lip = pocket.h * 0.4
    expect((lip - middle.y) / (sizes.cardH * middle.scale)).toBeCloseTo(0.38)
  })

  it("seals a school's course you do not have, and keeps yours as they are", () => {
    const data = dataFor('ana')
    const view = schoolView(data, 'example-academy', null)!
    const mine = new Set(wallOf(data).map(card => card.courseId))
    for (const course of view.courses) expect(Boolean(course.notYours)).toBe(!mine.has(course.id))
    expect(view.courses.some(course => course.notYours)).toBe(true)
  })
})
