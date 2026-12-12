import { afterEach, expect, it } from 'vitest'
import { add, getResolvedSlot, registerMod, resetPartsRegistry, type ModDefinition } from '../slots/registry'

afterEach(resetPartsRegistry)

it('does not let a rejected registration remove a later valid one', () => {
  const def = { id: 'example', name: 'Example' }
  const dispose = registerMod({ ...def, contributions: [add('unknown' as 'home.end@1', () => null)] })
  registerMod({ ...def, contributions: [add('home.end@1', () => null)] })
  dispose()
  expect(getResolvedSlot('home.end@1').items).toHaveLength(1)
})

it.each([null, {}, { op: 'tokens', target: 'home.end@1' }])('contains malformed contributions %j', entry => {
  expect(() => registerMod({ id: 'bad', name: 'Bad', contributions: [entry] } as ModDefinition)).not.toThrow()
})

it('does not mistake a built-in name for a quarantine entry', () => {
  registerMod({ id: 'constructor', name: 'Test', contributions: [add('home.end@1', () => null)] })
  expect(getResolvedSlot('home.end@1').items).toHaveLength(1)
})
