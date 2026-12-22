import { describe, expect, it } from 'vitest'
import { packShelves, type LibraryGroup, type YourLesson } from '../library/yours'
import { layOutStage } from '../library/player/stageLayout'
import { dampContinuously } from '../library/player/physics'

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

describe('damping', () => {
  it('damps half the way in one half time, whatever the frame rate', () => {
    expect(dampContinuously(0, 100, 50, 50)).toBeCloseTo(50)
    const twoSteps = dampContinuously(dampContinuously(0, 100, 50, 25), 100, 50, 25)
    expect(twoSteps).toBeCloseTo(50)
  })
})

describe('the stage of the new Library', () => {
  it.each([[390, 844], [390, 664], [360, 640], [430, 932], [844, 390], [820, 1180], [1440, 900], [1920, 1080], [1024, 700]])(
    'keeps the row, the picture and the keys apart on a %i by %i screen',
    (width, height) => {
      const at = layOutStage(width, height)
      const rowFoot = at.row.y + at.row.tile / 2
      expect(at.row.y - at.row.tile / 2).toBeGreaterThanOrEqual(0)
      expect(at.rim).toBeGreaterThan(rowFoot + 90)
      expect(at.rim + at.keyDepth + at.key * 0.66).toBeLessThan(height - 60)
      expect(at.object.width).toBeLessThanOrEqual(width * 1.03)
      // Its picture has a sixth of air above it, so that much may reach up behind the row.
      expect(at.rim - at.object.height * 0.84).toBeGreaterThan(rowFoot - 12)
      expect(at.key).toBeGreaterThanOrEqual(44)
    },
  )
})
