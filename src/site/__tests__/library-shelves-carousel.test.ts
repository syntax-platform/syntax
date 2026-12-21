import { describe, expect, it } from 'vitest'
import { packShelves, type LibraryGroup, type YourLesson } from '../library/yours'
import { layOut, SPACING } from '../library/carousel/BeatmapCarousel'
import { forStarDifficulty, starsForLesson } from '../library/carousel/OsuColour'
import { panelXOffset } from '../library/carousel/Panel'
import { dampContinuously, DragTracker, stepScroll, wheelTo, type ScrollState } from '../library/carousel/physics'

const group = (state: string, count: number) =>
  ({ state, title: state, lessons: Array.from({ length: count }, () => ({})) }) as unknown as LibraryGroup

describe('packShelves', () => {
  it('puts short sections side by side and keeps a full one alone', () => {
    const { shelves, coverRows, widest } = packShelves([group('in-progress', 3), group('not-started', 2), group('finished', 2)], 6)
    expect(shelves.map(shelf => shelf.map(g => g.state))).toEqual([['in-progress'], ['not-started', 'finished']])
    expect(coverRows).toBe(2)
    expect(widest).toBe(2)
  })

  it('never puts more covers on a shared shelf than there are columns', () => {
    const { shelves } = packShelves([group('in-progress', 4), group('not-started', 4)], 6)
    expect(shelves).toHaveLength(2)
  })

  it('lets a section wider than the columns wrap on a shelf of its own', () => {
    const { shelves, coverRows } = packShelves([group('just-made', 1), group('in-progress', 9)], 4)
    expect(coverRows).toBe(1 + 3)
    expect(shelves.at(-1)).toHaveLength(1)
  })
})

describe('carousel physics', () => {
  it('damps half the way in one half time, whatever the frame rate', () => {
    expect(dampContinuously(0, 100, 50, 50)).toBeCloseTo(50)
    const twoSteps = dampContinuously(dampContinuously(0, 100, 50, 25), 100, 50, 25)
    expect(twoSteps).toBeCloseTo(50)
  })

  it('eases a wheel notch to its place and stops', () => {
    const state: ScrollState = { current: 0, target: 0, decay: 0.01, dragging: false }
    wheelTo(state, { deltaY: 100, deltaMode: 0 }, 1000)
    expect(state.target).toBe(80)
    let frames = 0
    while (stepScroll(state, 1000, 16) && frames < 1000) frames++
    expect(state.current).toBe(80)
    expect(frames).toBeLessThan(200)
  })

  it('springs back inside the list after being pulled past its end', () => {
    const state: ScrollState = { current: -200, target: -200, decay: 0.01, dragging: false }
    let frames = 0
    while (stepScroll(state, 1000, 16) && frames < 2000) frames++
    expect(state.current).toBeCloseTo(0)
  })

  it('flings on with the speed of the drag', () => {
    const state: ScrollState = { current: 0, target: 0, decay: 0.01, dragging: true }
    const drag = new DragTracker()
    drag.start(0)
    for (let t = 16; t <= 96; t += 16) drag.move(state, -40, t, 5000)
    const released = state.target
    drag.end(state, 100, 5000)
    expect(state.target).toBeGreaterThan(released)
  })
})

describe('song select layout (converted from osu!)', () => {
  const course = (id: string, lessons: number) =>
    ({
      course: { id },
      site: { lessons: Array.from({ length: lessons }, (_, index) => ({ id: `${id}-${index}`, name: `Lesson ${index}` })) },
    }) as unknown as YourLesson

  it('opens only the chosen course, with osu! spacing around its lessons', () => {
    const { items } = layOut([{ state: 'in-progress', title: 'Continue', lessons: [course('a', 2), course('b', 3)] }], 'a')
    expect(items.map(item => item.kind)).toEqual(['group', 'course', 'lesson', 'lesson', 'course'])
    const [group, set, first, second, next] = items
    // A group and a set never overlap; an expanded set and its beatmaps sit apart; sets overlap their neighbours.
    expect(set!.y - (group!.y + group!.height)).toBe(SPACING * 2)
    expect(first!.y - (set!.y + set!.height)).toBe(SPACING)
    expect(next!.y - (second!.y + second!.height)).toBe(SPACING * 2)
  })

  it('gives a selected compacted course breathing room above and below (BeatmapCarousel.cs:83)', () => {
    const { items } = layOut(
      [{ state: 'in-progress', title: 'Continue', lessons: [course('a', 2), course('b', 3), course('c', 2)] }],
      null,
      undefined,
      'b',
    )
    const [, first, selected, third] = items
    expect(selected!.y - (first!.y + first!.height)).toBe(SPACING * 2)
    expect(third!.y - (selected!.y + selected!.height)).toBe(SPACING * 2)
  })

  it('moves panels at rest further off the edge than the chosen one (Panel.updateXOffset)', () => {
    expect(panelXOffset('course', true, true, true)).toBe(30)
    expect(panelXOffset('course', false, false, false)).toBe(30 + 100 + 25)
    expect(panelXOffset('lesson', false, false, false)).toBe(70 + 50 + 25)
  })

  it('colours a course from its first lesson in blue to its last in pink', () => {
    expect(forStarDifficulty(starsForLesson(0, 5))).toBe('rgb(79 192 255)')
    expect(forStarDifficulty(starsForLesson(4, 5))).toBe('rgb(198 69 184)')
  })
})
