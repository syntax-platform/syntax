import { describe, expect, it } from 'vitest'
import { shelfOf, SUBJECT_SHELVES, subtypeIn, subtypeOf, typeOf, wordsBeside } from '../src'
import { courseOf, type Plan } from '../src/plan'

describe('shelfOf', () => {
  it.each([['Math', 'Math'], [' maths ', 'Math'], ['Data', 'Math'], ['MPM2D', 'Math'], ['English', 'English'], ['Physics', 'Science'], ['Cell', 'Science'], ['Coding', 'Coding'], ['Computing', 'Coding']])('stands %s under %s', (subject, shelf) => {
    expect(shelfOf(subject)).toBe(shelf)
  })

  it.each([null, undefined, '', 'Beekeeping', 'constructor'])('stands %s under Other, which comes last', subject => {
    expect(shelfOf(subject)).toBe('Other')
    expect(SUBJECT_SHELVES.at(-1)).toBe('Other')
  })
})

describe('the subtype', () => {
  it('is read from the subject, and is blank when the subject names only a type or nothing known', () => {
    expect(['Algebra', 'python', 'HTML', 'Math', 'Computer Science', 'Beekeeping', null].map(subtypeOf)).toEqual(['Algebra', 'Python', 'Web Pages', null, null, null, null])
    expect(['Algebra', 'python', 'Beekeeping', ' ', null].map(typeOf)).toEqual(['Math', 'Coding', 'Beekeeping', null, null])
  })

  it('is taken from a topic only when it plainly names one', () => {
    for (const [topic, subtype] of [['Python lists', 'Python'], ['JavaScript for beginners', 'JavaScript'], ['Linear algebra', 'Linear Algebra'], ['C++ pointers', 'C++'], ['Python and SQL', null], ['How computers think', null], ['Javanese', null]] as const) {
      const found = subtypeIn('Math', topic) ?? subtypeIn('Coding', topic)
      expect(found, topic).toBe(subtype)
    }
  })

  it('is what a planned course is filed under, and never one of another type', () => {
    const plan = (more: Partial<Plan>) => courseOf({ subject: 'maths', topic: 'Slopes', learner: 'x', name: 'Slopes', goal: 'x', description: 'Work out a new case alone.', knows: [], later: [], lessons: [], ...more }, []).subject
    expect(plan({ subtype: 'algebra' })).toBe('Algebra')
    expect(plan({ subtype: 'Python' })).toBe('Math')
    expect(plan({ subtype: 'Everything' })).toBe('Math')
    expect(plan({ topic: 'Circles and angles' })).toBe('Geometry')
    expect(plan({ subject: 'history', topic: 'Rome' })).toBe('History')
  })

  it('is found with every other word of its type', () => {
    expect(wordsBeside('Math')).toContain('algebra')
    expect(wordsBeside('Maths')).toEqual(wordsBeside('Math'))
    expect(wordsBeside('Beekeeping')).toEqual(['beekeeping'])
  })
})
