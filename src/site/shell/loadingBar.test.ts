import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { PLACES } from './placeList'

const page = readFileSync('index.html', 'utf8')

it('the bar that stands there while Syntax loads has the same places as the real one, and its house stands beside that many', () => {
  const names = /<div class="boot-names">(.*?)<\/div>/.exec(page)![1]!
  expect([...names.matchAll(/href="([^"]+)"[^>]*>([^<]+)</g)].map(([, path, label]) => ({ path, label }))).toEqual(PLACES.map(({ path, label }) => ({ path, label })))
  expect(Number(/--names: (\d+);/.exec(page)![1])).toBe(PLACES.length)
})
