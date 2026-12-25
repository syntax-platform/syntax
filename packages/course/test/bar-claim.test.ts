import { describe, expect, it } from 'vitest'
import { barOf, claimInWords, claimOf, craftProblems, linksToDraw, reachOf, type CourseDoc } from '../src/index.js'
import { courseKinds } from '../src/parts/index.js'

const week = [{ label: 'Mon', value: 12 }, { label: 'Tue', value: 18 }, { label: 'Wed', value: 23 }, { label: 'Thu', value: 9 }]

describe('the bar an answer speaks of', () => {
  it.each([['Tue', 1], ['Monday', 0], [18, 1], ['None', null], [30, null], ['Monday sold the most', null], ['M', null], [null, null]])('%s', (said, bar) => expect(barOf(said, week)).toBe(bar))
  it('is none where it could be two', () => expect(barOf(9, [...week, { label: 'Fri', value: 9 }])).toBeNull())
})

describe('a claim about the bars', () => {
  it.each([
    ['Wed > Mon + Thu', true], ['Wed < Mon + Thu', false], ['Mon < Tue < Wed', true], ['Mon < Tue < Wed < Thu', false],
    ['Tue = 2 x Thu', true], ['Mon = 2 x Thu', false], ['Tue > 15', true], ['Monday < Tuesday', true],
  ])('%s is %s', (claim, holds) => expect(claimOf(claim, week)!.every(link => link.holds)).toBe(holds))

  it.each(['Wed', 'x < 3', 'Wed > Fri', 'Mon + 3 > Wed', '3 < 4', 'Tue = 9 x Thu'])('%s is none', claim => expect(claimOf(claim, week)).toBeNull())

  it('is drawn whole when true, and only where it breaks when false', () => {
    expect(linksToDraw(claimOf('Mon < Tue < Wed', week)!)).toHaveLength(2)
    expect(linksToDraw(claimOf('Mon < Tue < Wed < Thu', week)!).map(link => link.left.bars)).toEqual([[2]])
  })

  it('has its room in the chart from the start, whichever answer makes it', () => {
    expect(reachOf(week, ['Yes', 'Wed > Mon + Tue'])).toBe(30)
    expect(reachOf(week, ['Mon', 12])).toBe(23)
  })

  it('is said in words', () => {
    expect(claimInWords('Wed > Mon + Thu', week)).toBe('Wed is 23. Mon and Thu come to 21, 2 less.')
    expect(claimInWords('Monday', week)).toBe('Mon is 12.')
    expect(claimInWords('None', week)).toBe('')
  })
})

describe('the checker', () => {
  const found = (right?: string, wrong?: string, chart = true) => craftProblems({
    schemaVersion: 1, levelSize: 5, id: 'c', kind: 'course', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [{
      id: 'p', kind: 'choose-one', ...(chart ? { before: [{ figure: { type: 'bars', title: 'Cups', bars: week } }] } : {}),
      input: { prompt: 'Did Wednesday sell more than Monday and Thursday together?', choices: [{ id: 'y', label: 'Yes', shows: right }, { id: 'n', label: 'No', hint: 'Add them.', shows: wrong }], answer: 'y', why: 'It did.' },
    }] }],
  } as CourseDoc, courseKinds()).filter(problem => problem.code === 'picture-claim').map(problem => problem.message)

  it('passes a true right answer and a false wrong one', () => expect(found('Wed > Mon + Thu', 'Wed < Mon + Thu')).toEqual([]))
  it('refuses a claim that the chart belies', () => {
    expect(found('Wed < Mon')[0]).toMatch(/not true/)
    expect(found('Wed > Mon', 'Tue > Mon')[0]).toMatch(/wrong answer/i)
    expect(found('Fri > Mon')[0]).toMatch(/bars are Mon, Tue, Wed, Thu/)
    expect(found('Wed > Mon', undefined, false)[0]).toMatch(/no bar chart/)
  })
})
