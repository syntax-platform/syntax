import { describe, expect, it } from 'vitest'
import { shelfOf, SUBJECT_SHELVES } from '../src'

describe('shelfOf', () => {
  it.each([['Math', 'Math'], [' maths ', 'Math'], ['Data', 'Math'], ['English', 'English'], ['Physics', 'Science'], ['Coding', 'Computing']])('stands %s under %s', (subject, shelf) => {
    expect(shelfOf(subject)).toBe(shelf)
  })

  it.each([null, undefined, '', 'Beekeeping', 'constructor'])('stands %s under Other, which comes last', subject => {
    expect(shelfOf(subject)).toBe('Other')
    expect(SUBJECT_SHELVES.at(-1)).toBe('Other')
  })
})
