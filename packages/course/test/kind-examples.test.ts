import { expect, it } from 'vitest'
import { courseKinds } from '../src/parts/index.js'

// Not when a kind is registered: that would be worked out again on every learner's device as Syntax opens.
it.each(courseKinds().list().map(kind => [kind.kind, kind] as const))('the example of %s keeps to its own rules', (_, { input, example }) => {
  expect(input.safeParse(example).error?.issues ?? []).toEqual([])
})
