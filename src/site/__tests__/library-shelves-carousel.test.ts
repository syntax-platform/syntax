import { describe, expect, it } from 'vitest'
import { packShelves, type LibraryGroup, type YourLesson } from '../library/yours'
import { HEIGHTS, layOut } from '../library/player/listLayout'
import { dampContinuously, DragTracker, MOST_STRETCH, stepScroll, wheelTo, type ScrollState } from '../library/player/physics'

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

describe('stretching past an end', () => {
  const settle = (state: ScrollState) => {
    let most = 0
    let frames = 0
    while (stepScroll(state, 1000, 16) && frames < 2000) {
      most = Math.max(most, -state.current)
      frames++
    }
    return { most, frames }
  }

  it('stretches and comes back in one movement, never past the end again', () => {
    const state: ScrollState = { current: 0, target: 0, decay: 0.01, dragging: false }
    wheelTo(state, { deltaY: -100, deltaMode: 0 }, 1000)
    const { most, frames } = settle(state)
    expect(most).toBeGreaterThan(5)
    expect(state.current).toBe(0)
    expect(frames * 16).toBeLessThan(1500)
  })

  it('never goes further than it can stretch, however long the wheel is turned', () => {
    const state: ScrollState = { current: 0, target: 0, decay: 0.01, dragging: false }
    let most = 0
    for (let i = 0; i < 200; i++) {
      wheelTo(state, { deltaY: -100, deltaMode: 0 }, 1000)
      stepScroll(state, 1000, 16)
      most = Math.max(most, -state.current)
    }
    expect(most).toBeGreaterThan(60)
    expect(most).toBeLessThanOrEqual(MOST_STRETCH)
    settle(state)
    expect(state.current).toBe(0)
  })

  it('lets you stretch again immediately while snapping back without a dead zone', () => {
    const state: ScrollState = { current: 0, target: 0, decay: 0.01, dragging: false }
    wheelTo(state, { deltaY: -100, deltaMode: 0, timeStamp: 10 }, 1000)
    for (let i = 0; i < 12; i++) stepScroll(state, 1000, 16)
    // Snapping back near the edge: a fresh outward scroll stretches right back out.
    const before = state.current
    wheelTo(state, { deltaY: -100, deltaMode: 0, timeStamp: 300 }, 1000)
    stepScroll(state, 1000, 16)
    stepScroll(state, 1000, 16)
    expect(state.current).toBeLessThan(before)
    settle(state)
    expect(state.current).toBe(0)
  })

  it('accumulates every inward scroll event while stretched instead of overwriting target', () => {
    const state: ScrollState = { current: -90, target: -120, decay: 0.018, dragging: false }
    for (let i = 0; i < 10; i++) {
      wheelTo(state, { deltaY: 25, deltaMode: 0, timeStamp: 100 + i * 16 }, 1000)
      stepScroll(state, 1000, 16)
    }
    // 10 * 25 = 250px inward from -90 -> target should be well inside the list (+160), never stuck at +25.
    expect(state.target).toBeGreaterThan(120)
    while (stepScroll(state, 1000, 16)) {}
    expect(state.current).toBeCloseTo(state.target, 1)
  })
})

describe('the list of courses', () => {
  const course = (id: string, lessons: number) =>
    ({
      course: { id, completedLessons: 0, totalLessons: lessons, hasOpenedLesson: false, finishedAt: null },
      site: { progress: { completedLessonIds: [] }, lessons: Array.from({ length: lessons }, (_, index) => ({ id: `${id}-${index}`, name: `Lesson ${index}` })) },
    }) as unknown as YourLesson

  it('opens only the chosen course, and no two rows overlap', () => {
    const { items } = layOut([{ state: 'in-progress', title: 'Continue', lessons: [course('a', 2), course('b', 3)] }], 'a')
    expect(items.map(item => item.kind)).toEqual(['group', 'course', 'lesson', 'lesson', 'course'])
    for (let i = 1; i < items.length; i++) expect(items[i]!.y).toBeGreaterThanOrEqual(items[i - 1]!.y + items[i - 1]!.height)
    expect(items[1]!.height).toBeGreaterThan(HEIGHTS.course)
    expect(items.at(-1)!.height).toBe(HEIGHTS.course)
  })

  it('chunks long courses to 3 lessons at first, steps by 3, switches to Show All after 2 presses, and anchors mid-course progress', () => {
    const big = course('big', 15)
    const groups = [{ state: 'in-progress', title: 'Continue', lessons: [big] }]

    const step0 = layOut(groups, 'big', undefined, 'big', { lessonReveal: { afterSteps: 0, beforeSteps: 0 } })
    expect(step0.items.filter(item => item.kind === 'lesson')).toHaveLength(3)
    expect(step0.items.at(-1)).toMatchObject({ kind: 'more', action: 'after', label: 'Show 3 More', meta: '12 left' })

    const step1 = layOut(groups, 'big', undefined, 'big', { lessonReveal: { afterSteps: 1, beforeSteps: 0 } })
    expect(step1.items.filter(item => item.kind === 'lesson')).toHaveLength(6)
    expect(step1.items.at(-1)).toMatchObject({ kind: 'more', action: 'after', label: 'Show 3 More', meta: '9 left' })

    const step2 = layOut(groups, 'big', undefined, 'big', { lessonReveal: { afterSteps: 2, beforeSteps: 0 } })
    expect(step2.items.filter(item => item.kind === 'lesson')).toHaveLength(9)
    expect(step2.items.at(-1)).toMatchObject({ kind: 'more', action: 'all', label: 'Show All 15 Lessons', meta: '6 left' })

    const stepAll = layOut(groups, 'big', undefined, 'big', { lessonReveal: { afterSteps: Infinity, beforeSteps: Infinity } })
    expect(stepAll.items.filter(item => item.kind === 'lesson')).toHaveLength(15)
    expect(stepAll.items.at(-1)).toMatchObject({ kind: 'more', action: 'fewer', label: 'Show Fewer' })

    // Mid-course progress (e.g. on Lesson 7): anchors around Lesson 7 with an earlier control above and more below.
    const mid = layOut(groups, 'big', undefined, 'big', {
      selectedLessonId: 'big-6',
      lessonReveal: { afterSteps: 0, beforeSteps: 0 },
    })
    const midLessons = mid.items.filter(item => item.kind === 'lesson').map(item => item.lessonIndex)
    expect(midLessons).toEqual([5, 6, 7])
    expect(mid.items.find(item => item.kind === 'more' && item.action === 'before')).toMatchObject({
      label: 'Show 3 Earlier',
      meta: '5 earlier',
    })
    expect(mid.items.find(item => item.kind === 'more' && item.action === 'after')).toMatchObject({
      label: 'Show 3 More',
      meta: '7 left',
    })

    // A 4-lesson course never hides 1 single lesson behind a Show More/Earlier row or shows Show Fewer unasked.
    const four = course('four', 4)
    const fourOut = layOut([{ state: 'in-progress', title: 'Continue', lessons: [four] }], 'four', undefined, 'four', {
      selectedLessonId: 'four-2',
      lessonReveal: { afterSteps: 0, beforeSteps: 0 },
    })
    expect(fourOut.items.filter(item => item.kind === 'lesson')).toHaveLength(4)
    expect(fourOut.items.filter(item => item.kind === 'more')).toHaveLength(0)
  })
})
