import { expect, it } from 'vitest'
import { courseLessonTypes } from '../src/parts/index.js'

// Not when a kind is registered: that would be worked out again on every learner's device as Syntax opens.
it.each(courseLessonTypes().list().map(lessonType => [lessonType.kind, lessonType] as const))('the example of %s keeps to its own rules', (_, { input, example }) => {
  expect(input.safeParse(example).error?.issues ?? []).toEqual([])
})
