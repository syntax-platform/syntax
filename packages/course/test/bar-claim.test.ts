import { describe, expect, it } from 'vitest'
import { barOf, claimInWords, claimOf, craftProblems, LessonEngine, linksToDraw, pictureReply, reachOf, type CourseDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'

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
    expect(claimInWords('Mon = 2 x Thu', week)).toBe('Mon is 12. 2 times Thu is 18, 6 more.')
    expect(claimInWords('Monday', week)).toBe('Mon is 12.')
    expect(claimInWords('None', week)).toBe('')
  })
})

describe('the checker', () => {
  const found = (right?: string, wrong?: string, figure: object | false = { type: 'bars', title: 'Cups', bars: week }) => craftProblems({
    schemaVersion: 1, levelSize: 5, id: 'c', kind: 'course', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [{
      id: 'p', kind: 'choose-one', ...(figure ? { before: [{ figure }] } : {}),
      input: { prompt: 'Did Wednesday sell more than Monday and Thursday together?', choices: [{ id: 'y', label: 'Yes', shows: right }, { id: 'n', label: 'No', hint: 'Add them.', shows: wrong }], answer: 'y', why: 'It did.' },
    }] }],
  } as CourseDoc, courseLessonTypes()).filter(problem => problem.code === 'picture-claim').map(problem => problem.message)

  it('passes a true right answer and a false wrong one', () => expect(found('Wed > Mon + Thu', 'Wed < Mon + Thu')).toEqual([]))
  it('refuses a claim that the chart belies', () => {
    expect(found('Wed < Mon')[0]).toMatch(/not true/)
    expect(found('Wed > Mon', 'Tue > Mon')[0]).toMatch(/wrong answer/i)
    expect(found('Fri > Mon')[0]).toMatch(/bars are Mon, Tue, Wed, Thu/)
    expect(found('Wed > Mon', undefined, false)[0]).toMatch(/no bar chart/)
  })
  it('takes the name of a place under a number line, and no other', () => {
    const line = { type: 'number-line', low: -5, high: 5, step: 1, marks: [{ at: -4, name: 'A' }, { at: 3, name: 'B' }] }
    expect(found('B', 'A', line)).toEqual([])
    expect(found('B', 'C', line)[0]).toMatch(/places are A, B/)
  })
})

describe('the reply to a wrong answer', () => {
  const replyTo = (hint?: string) => {
    const engine = new LessonEngine([{
      id: 'p', kind: 'choose-one', before: [{ figure: { type: 'bars', title: 'Cups', bars: week } }],
      input: { prompt: 'What do the bars say?', choices: [{ id: 'a', label: 'They fall at the end', shows: 'Wed > Thu' }, { id: 'b', label: 'They always grow', shows: 'Mon < Tue < Wed < Thu', hint }, { id: 'c', label: 'Mon' }, { id: 'd', label: 'Nothing' }], answer: 'a', why: 'They fall.' },
    }], courseLessonTypes())
    const said = (value: string) => { engine.send({ type: 'answer', value }); const { note, hint } = engine.send({ type: 'check' }); return note || hint }
    return [said('b'), said('c')]
  }
  it('says what the chart shows where nobody wrote a hint', () => expect(replyTo()).toEqual(['Wed is 23. Thu is 9, 14 less.', 'Mon is 12. Read the question once more.']))
  it('calls a bar what the answers call it', () => {
    const page = (labels: string[]) => ({ id: 'p', kind: 'choose-one', before: [{ figure: { type: 'bars' as const, title: 'Cups', bars: week } }], input: { prompt: 'Which day?', choices: labels.map(label => ({ id: label, label })) } })
    expect(pictureReply(page(['Monday', 'Wednesday']), 'Wed < Mon + Thu')).toBe('Wednesday is 23. Monday and Thu come to 21, 2 less.')
    expect(pictureReply(page(['Monday', 'Monster']), 'Mon')).toBe('Mon is 12. Read the question once more.')
  })
  it('never replaces a written hint', () => expect(replyTo('Look at Thursday.')[0]).toBe('Look at Thursday.'))
})
