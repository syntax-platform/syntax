import { expect, it } from 'vitest'
import { SCENES } from '../../shell/space/scenes'
import { CHANGES } from '../changes'
import { bannerOf, bannerProblems, isBig, labelOf, numberOf, PLACES } from './choose'
import { pictureOfPlace } from './picture'

const numbered = (patch: number, minor = 2) => ({ id: `v0.${minor}.${patch}`, version: `v0.${minor}.${patch}` })
const beta = (count: number) => ({ id: `release-v1.0.0-beta.${count}`, version: `v1.0.0-beta.${count}` })
const sceneOf = (one: { id: string; version?: string }) => PLACES[bannerOf(one).place][0]

it('gives every version a banner, the same one each time, and in another world than its neighbours', () => {
  const lists = [CHANGES, Array.from({ length: 120 }, (_, i) => numbered(i)), Array.from({ length: 40 }, (_, i) => numbered(i, 9)), Array.from({ length: 40 }, (_, i) => beta(i + 1))]
  // The Betas nobody wrote about stand between the last Stable and the first written one.
  const next = (a: { version?: string }, b: { version?: string }) => !!a.version?.includes('beta') === !!b.version?.includes('beta')
  for (const list of lists) {
    list.forEach((one, i) => {
      expect(PLACES, one.id).toHaveProperty(bannerOf(one).place)
      expect(bannerOf({ ...one })).toEqual(bannerOf(one))
      if (i > 0 && next(one, list[i - 1]!)) expect(sceneOf(one), `${one.id} after ${list[i - 1]!.id}`).not.toBe(sceneOf(list[i - 1]!))
    })
  }
  // A week of versions is a week of worlds, and a place comes back only after three weeks at the soonest.
  expect(new Set(Array.from({ length: 7 }, (_, i) => sceneOf(numbered(i + 20)))).size).toBe(7)
  for (let i = 1; i < 60; i++) expect(Array.from({ length: 20 }, (_, back) => bannerOf(numbered(i + back + 1)).place)).not.toContain(bannerOf(numbered(i)).place)
})

it('tells the versions of the list apart: no two beside each other in one scene, and no place again within twelve rows', () => {
  // With every Beta, also those a build adds from their commits, and with only the written ones.
  const betas = Array.from({ length: 27 }, (_, i) => beta(27 - i))
  const first = CHANGES.findIndex(change => !change.version?.includes('beta'))
  for (const list of [CHANGES, [...CHANGES.filter(change => change.version?.includes('beta')), ...betas, ...CHANGES.slice(first)]]) {
    list.forEach((one, i) => {
      const before = list.slice(Math.max(0, i - 11), i)
      if (i) expect(sceneOf(one), `${one.id} after ${list[i - 1]!.id}`).not.toBe(sceneOf(list[i - 1]!))
      expect(before.filter(other => bannerOf(other).place === bannerOf(one).place).map(other => other.id), one.id).toEqual([])
    })
  }
})

it('writes only the number on a sign', () => {
  expect(['v1.0.0-beta.29', 'v0.2.40', 'v1.0.0-alpha.20261226.7', 'v1.0.0', undefined].map(version => numberOf({ id: 'x', version }))).toEqual(['29', '0.2.40', '7', '1.0.0', ''])
})

it.each([false, true])('looks only at spots that are in their picture, each with a ground (sign: %s)', sign => {
  for (const place of Object.keys(PLACES) as (keyof typeof PLACES)[]) {
    const { look, back } = pictureOfPlace(place, sign)
    const { '--x': x, '--y': y, '--across': w, '--down': h } = look as Record<string, number>
    expect(SCENES.some(scene => scene.w === w && scene.h === h)).toBe(true)
    expect(x! > 0 && x! < w! && y! > 0 && y! < h!, place).toBe(true)
    expect(back.backgroundImage).toContain('url(')
  }
})

it('writes the whole version, and knows a big one', () => {
  expect(['v0.2.28', 'v0.1', 'v1.0.0-beta.9', 'v1.0.0-alpha.20261226.7', undefined].map(version => labelOf({ id: 'x', version }))).toEqual(['v0.2.28', 'v0.1', 'v1.0.0 Beta 9', 'v1.0.0 Alpha 7', ''])
  expect(bannerOf(numbered(28)).word).toBe('v0.2.28')
  // A Beta that leads to a big version is not one.
  expect([numbered(28), numbered(0), beta(3), { ...numbered(28), big: true }].map(isBig)).toEqual([false, true, false, true])
})

it('takes what the entry chose, and the rest from the version', () => {
  const banner = { place: 'sea-moon', word: 'Graphs' } as const
  expect(bannerOf({ ...numbered(5), banner })).toEqual({ ...banner, mood: 'calm' })
  expect(bannerProblems({ ...numbered(5), banner })).toEqual([])
  expect(bannerProblems(numbered(5))).toEqual([])
})

it('refuses anything else, and says what to write', () => {
  const said = (banner: unknown, version = numbered(5)) => bannerProblems({ ...version, banner } as never).join(' ')
  expect(said({ place: 'moon' })).toMatch(/"moon" is not a place\. Choose from sea-moon, /)
  expect(said({ place: 'toString' })).toContain('is not a place')
  expect(said({ word: 'Two words' })).toContain('one word of up to 9 letters')
  expect(said({ word: 'Extraordinary' })).toContain('one word of up to 9 letters')
  expect(said({ mood: 'happy' })).toContain('Choose from calm, rocks')
  expect(said({ colour: 'red' })).toContain('A banner has place, word and mood.')
  for (const wrong of ['sea-moon', null, ['sea-moon']]) expect(said(wrong)).toContain('write it like "banner": {')
  // A big version chooses for itself.
  expect(said(undefined, numbered(0))).toContain('a big version chooses its own')
  expect(said({ mood: 'calm' }, numbered(0))).toMatch(/banner\.place: .*banner\.word: /)
})
