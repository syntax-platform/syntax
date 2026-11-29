import assert from 'node:assert/strict'
import test from 'node:test'
import { splitByDuration } from '../e2e/shards.mjs'

test('E2E shards assign every test file exactly once regardless of discovery order', () => {
  const files = ['d.test.mjs', 'b.test.mjs', 'a.test.mjs', 'c.test.mjs', 'new.test.mjs']
  const timings = { 'a.test.mjs': 31, 'b.test.mjs': 20, 'c.test.mjs': 20, 'd.test.mjs': 1 }
  const result = splitByDuration(files, timings, 2)
  assert.deepEqual(result, [['a.test.mjs', 'c.test.mjs'], ['new.test.mjs', 'b.test.mjs', 'd.test.mjs']])
  assert.deepEqual(splitByDuration(files.toReversed(), timings, 2), result)
  assert.deepEqual(result.flat().sort(), files.toSorted())
})

test('E2E shards reject counts that would create an empty shard', () => {
  for (const count of [0, 1.5, 3]) {
    assert.throws(() => splitByDuration(['a.test.mjs', 'b.test.mjs'], {}, count), /Shard count/)
  }
})
