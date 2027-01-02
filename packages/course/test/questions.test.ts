import { judge as judgeOrder } from '../src/lesson-types/put-in-order.js'
import { describe, expect, it } from 'vitest'
import { applyOp, builtInLessonTypes, checkCourse, newCourse, taskOf, type CourseDoc } from '../src/index.js'
import { chooseManyType, judge as judgeChooseMany } from '../src/lesson-types/choose-many.js'
import { fillGapsType, gapTiles, type FillGapsAnswer, type FillGapsInput } from '../src/lesson-types/fill-gaps.js'
import { matchPairsInput, matchPairsType, judge as judgeMatchPairs, pairToldOf } from '../src/lesson-types/match-pairs.js'
import { putInOrderInput, putInOrderType, dealt, firstWrong, judge as judgePutInOrder, placesRight, pushedIn, shuffled } from '../src/lesson-types/put-in-order.js'
import { courseLessonTypes } from '../src/parts/index.js'

const lessonTypes = builtInLessonTypes()

const slope = 'Slope is how steep a line is.'
const steeper = 'A steeper line rises more for the same run.'

function course(): CourseDoc {
  return {
    ...newCourse('slope', 'Slope of a Line'),
    lessons: [
      {
        id: 'rise',
        name: 'Rise over run',
        pages: [
          { id: 'read', kind: 'text', input: { body: 'Slope is rise over run.' } },
          {
            id: 'try',
            kind: 'choose-one',
            input: {
              prompt: 'Rise 2, run 4?',
              choices: [
                { id: 'a', label: '1/2' },
                { id: 'b', label: '2' },
              ],
              answer: 'a',
              why: 'Slope is rise over run.',
            },
          },
        ],
      },
      {
        id: 'sign',
        name: 'Positive and negative',
        pages: [{ id: 'up', kind: 'text', input: { body: 'Up is positive.' } }],
      },
    ],
  }
}

describe('facts on the course card', () => {
  it('sets up to three sentences through course.describe, and undo puts them back', () => {
    const before = course()
    const edited = applyOp(before, { op: 'course.describe', args: { facts: [slope, steeper] } }, lessonTypes)
    expect(edited.ok).toBe(true)
    if (!edited.ok) return
    expect(edited.course.facts).toEqual([slope, steeper])
    expect(edited.course.description).toBeUndefined()
    const back = applyOp(edited.course, edited.undo, lessonTypes)
    expect(back.ok && back.course).toEqual(before)
  })

  it('refuses a fact that is not one plain sentence, and a fourth fact', () => {
    const short = applyOp(course(), { op: 'course.describe', args: { facts: ['Too short.'] } }, lessonTypes)
    expect(short.ok).toBe(false)
    if (!short.ok) expect(short.fix).toMatch(/plain sentence of 20 to 140 characters/)

    const bare = applyOp(course(), { op: 'course.describe', args: { facts: ['This fact never ends as a sentence at all'] } }, lessonTypes)
    expect(bare.ok).toBe(false)
    if (!bare.ok) expect(bare.fix).toMatch(/full stop/)

    const many = applyOp(course(), { op: 'course.describe', args: { facts: [slope, steeper, slope, steeper] } }, lessonTypes)
    expect(many.ok).toBe(false)
    if (!many.ok) expect(many.fix).toMatch(/at most 3 facts/)

    const empty = applyOp(course(), { op: 'course.describe', args: {} }, lessonTypes)
    expect(empty.ok).toBe(false)
    if (!empty.ok) expect(empty.fix).toMatch(/description, a list of facts, or both/)
  })
})

describe('page.move', () => {
  it('moves a page within its lesson and into another lesson, and undo puts it back exactly', () => {
    const before = course()
    const within = applyOp(before, { op: 'page.move', args: { lessonId: 'rise', pageId: 'try', to: 0 } }, lessonTypes)
    expect(within.ok).toBe(true)
    if (!within.ok) return
    expect(within.course.lessons[0]!.pages.map(page => page.id)).toEqual(['try', 'read'])
    const back = applyOp(within.course, within.undo, lessonTypes)
    expect(back.ok && back.course).toEqual(before)

    const across = applyOp(before, { op: 'page.move', args: { lessonId: 'rise', pageId: 'try', toLessonId: 'sign', to: 0 } }, lessonTypes)
    expect(across.ok).toBe(true)
    if (!across.ok) return
    expect(across.course.lessons[0]!.pages.map(page => page.id)).toEqual(['read'])
    expect(across.course.lessons[1]!.pages.map(page => page.id)).toEqual(['try', 'up'])
    const restored = applyOp(across.course, across.undo, lessonTypes)
    expect(restored.ok && restored.course).toEqual(before)
  })

  it('refuses an unknown page or lesson, and a move that would empty a lesson', () => {
    const missingPage = applyOp(course(), { op: 'page.move', args: { lessonId: 'rise', pageId: 'nope', to: 0 } }, lessonTypes)
    expect(missingPage.ok).toBe(false)
    if (!missingPage.ok) expect(missingPage.fix).toMatch(/has no page "nope"/)

    const missingLesson = applyOp(course(), { op: 'page.move', args: { lessonId: 'rise', pageId: 'try', toLessonId: 'gone', to: 0 } }, lessonTypes)
    expect(missingLesson.ok).toBe(false)
    if (!missingLesson.ok) expect(missingLesson.fix).toMatch(/no lesson "gone"/)

    const only = course()
    only.lessons[1] = { id: 'sign', name: 'Positive and negative', pages: [{ id: 'up', kind: 'text', input: { body: 'Up is positive.' } }] }
    const emptied = applyOp(only, { op: 'page.move', args: { lessonId: 'sign', pageId: 'up', toLessonId: 'rise', to: 2 } }, lessonTypes)
    expect(emptied.ok).toBe(false)
    if (!emptied.ok) expect(emptied.fix).toMatch(/has no pages/)
  })
})

describe('fill-gaps', () => {
  const kind = fillGapsType.question!
  const at = (...says: (string | null)[]) => says.map(one => gapTiles(q).find(tile => tile.says === one)?.id ?? null)
  const q: FillGapsInput = { prompt: 'Say it.', text: '___ and ___, then ___', answers: ['salt', 'pepper', 'eat'], extra: ['sleep'], also: [['pepper', 'salt', 'eat']], mistakes: [{ put: 'sleep', gap: 3, say: 'Not yet.' }] }

  it('takes another right way, and keeps what was right of a wrong one', () => {
    expect(kind.judge(q, at('salt', 'pepper', 'eat'))).toEqual({ outcome: 'right' })
    expect(kind.judge(q, at('pepper', 'salt', 'eat'))).toEqual({ outcome: 'right' })
    expect(kind.judge(q, at('pepper', 'salt', 'sleep'))).toEqual({ outcome: 'wrong', note: 'Not yet.' })
    expect(kind.retry!(q, at('pepper', 'salt', 'sleep'))).toEqual(at('pepper', 'salt', null))
    expect(kind.judge(q, at('sleep', 'eat', 'salt'))).toMatchObject({ note: 'Gaps 1, 2 and 3 are not right yet.' })
  })

  it('takes both ways round a multiplication, and only that', () => {
    const says = (text: string, ...put: string[]) => {
      const one: FillGapsInput = { prompt: 'Finish it.', text, answers: ['price', 'tickets'], extra: ['total'] }
      return kind.judge(one, put.map(tile => gapTiles(one).find(({ says }) => says === tile)!.id)).outcome
    }
    expect(says('print(___ * ___)', 'tickets', 'price')).toBe('right')
    expect(says('print(___ * ___)', 'tickets', 'total')).toBe('wrong')
    expect(says('print(___ + ___)', 'tickets', 'price')).toBe('wrong')
    expect(says('print(9 / ___ * ___)', 'tickets', 'price')).toBe('wrong')
    expect(says('print(___ * ___ ** 2)', 'tickets', 'price')).toBe('wrong')
  })

  it('can be played by a program from what it offers', () => {
    let a = kind.begin(q)
    for (const says of q.answers) {
      const place = kind.offers!(q, a).find(offer => offer.action === 'place')!
      const tile = /(t\d) is "([^"]+)"/g
      const id = [...place.args.tile!.purpose.matchAll(tile)].find(found => found[2] === says)![1]
      a = (kind.act!(q, a, { action: 'place', tile: id, space: place.args.space!.oneOf[0] }) as { value: FillGapsAnswer }).value
    }
    expect(kind.judge(q, a)).toEqual({ outcome: 'right' })
    expect(kind.act!(q, a, { action: 'move', from: '1', to: '3' })).toMatchObject({ ok: true, value: at('eat', 'pepper', 'salt') })
    expect(kind.act!(q, a, { action: 'place', tile: 't9', space: '1' })).toMatchObject({ ok: false })
  })
})

describe('choose-many, match-pairs and put-in-order', () => {
  it('judges each kind and says the right answer in words', () => {
    expect(judgeChooseMany(chooseManyType.example, new Set(['two', 'four']))).toEqual({ right: true, rightAnswer: '2 and 4' })
    expect(judgeChooseMany(chooseManyType.example, new Set(['two'])).right).toBe(false)

    expect(judgeMatchPairs(matchPairsType.example, { half: 'half', one: 'one', two: 'two' }).right).toBe(true)
    expect(judgeMatchPairs(matchPairsType.example, { half: 'two', one: 'one', two: 'half' })).toMatchObject({
      right: false,
      rightAnswer: 'Rise 2, run 4 matches 1/2, Rise 3, run 3 matches 1, and Rise 6, run 3 matches 2',
    })

    expect(judgePutInOrder(putInOrderType.example, ['warm', 'rise', 'cool', 'fall'])).toEqual({
      right: true,
      rightAnswer: 'The sun warms the sea, Water rises into the air as a gas, High up it cools into tiny drops, and The drops join, grow heavy and fall',
    })
    expect(judgePutInOrder(putInOrderType.example, ['rise', 'warm', 'cool', 'fall']).right).toBe(false)
  })

  it('takes any order of a program that does the same, and no other', () => {
    const right = (lines: string[], ...answer: number[]) => judgePutInOrder({ prompt: 'Build it.', items: lines.map((label, n) => ({ id: `${n}`, label })) }, answer.map(String)).right
    const sum = ['a = "3"', '`b = "4"`', 'total = int(a) + int(b)', 'print(total)']
    expect(right(sum, 0, 1, 2, 3)).toBe(true)
    expect(right(sum, 1, 0, 2, 3)).toBe(true)
    expect(right(sum, 0, 2, 1, 3)).toBe(false)
    expect(right(sum, 1, 0, 3, 2)).toBe(false)
    // One uses the other, one name twice, one that asks the person, one inside a block, and words that are no program.
    expect(right(['a = 1', 'b = a + 1', 'print(b)'], 1, 0, 2)).toBe(false)
    expect(right(['a = 1', 'a = 2', 'print(a)'], 1, 0, 2)).toBe(false)
    expect(right(['a = input()', 'b = input()', 'print(b)'], 1, 0, 2)).toBe(false)
    expect(right(['if ready:', '    a = 1', 'b = 2'], 0, 2, 1)).toBe(false)
    expect(right(['if ready:', 'a = 1', 'b = 2'], 0, 2, 1)).toBe(false)
    expect(right(['Read the rise', 'Read the run', 'Divide'], 1, 0, 2)).toBe(false)
    expect(right(['a = 1', 'b = "a"', 'print(b)'], 1, 0, 2)).toBe(true)
    expect(right(['a = 1', 'b = 2', 'print(b)'], 0, 0, 2)).toBe(false)
    // Above the first block, a plain value and a line that names something else may come in either order.
    const game = ['import random', 'secret = random.randint(1, 10)', 'guess = 0', 'while guess != secret:', '    guess = int(input())', 'print("Correct")']
    expect(right(game, 2, 0, 1, 3, 4, 5)).toBe(true)
    expect(right(game, 0, 2, 1, 3, 4, 5)).toBe(true)
    expect(right(game, 1, 0, 2, 3, 4, 5)).toBe(false)
    expect(right(game, 0, 1, 3, 2, 4, 5)).toBe(false)
    const asks = ['secret = 7', 'guess = int(input("Guess: "))', 'while guess != secret:', '    guess = int(input("Guess: "))', 'print("Correct")']
    expect(right(asks, 1, 0, 2, 3, 4)).toBe(true)
    expect(right(['n = 3', 'total = n * 2', 'while total > 0:', '    total = total - 1'], 1, 0, 2, 3)).toBe(false)
  })

  it('takes two lines that say the same in either place, and two sums that a later step adds up', () => {
    const page = (labels: string[]) => ({ prompt: 'Order it.', items: labels.map((label, n) => ({ id: `${n}`, label })) })
    const right = (labels: string[], ...answer: number[]) => judgePutInOrder(page(labels), answer.map(String)).right
    const twice = ['score = 0', 'print(score)', 'score = 5', 'print(score)']
    expect(right(twice, 0, 3, 2, 1)).toBe(true)
    expect(right(twice, 0, 1, 3, 2)).toBe(false)
    expect(placesRight(page(twice), ['0', '3', '1', '2'])).toEqual([true, true, false, false])
    const parts = ['Four 10%s = 4 × £20 = £80', 'Seven 1%s = 7 × £2 = £14', '47% = £80 + £14 = £94']
    expect(right(parts, 1, 0, 2)).toBe(true)
    expect(right(parts, 0, 2, 1)).toBe(false)
    expect(right(['Find 10%: £250 ÷ 10 = £25', 'Take it off: £250 - £25', 'The price is £225'], 1, 0, 2)).toBe(false)
    // The first uses what the second gives.
    expect(right(['3 + 4 = 7', '7 × 2 = 14', '14 - 7 = 7'], 1, 0, 2)).toBe(false)
    for (let seed = 0; seed < 200; seed++) expect(right(parts, ...dealt(page(parts), seed).map(Number))).toBe(false)
  })

  it('keeps the spaces before a line of a program, with backticks or without', () => {
    const labels = ['`if points >= 50:`', '`    print("Gold!")`', '    print("Well done")', '  `x = 1`', '\tprint(x)', 'print("Bye")  ']
    const kept = putInOrderInput.parse({ prompt: 'Build it.', items: labels.map((label, n) => ({ id: `${n}`, label })) }).items.map(({ label }) => pushedIn(label))
    expect(kept).toEqual([
      { spaces: 0, text: '`if points >= 50:`' }, { spaces: 4, text: '`print("Gold!")`' }, { spaces: 4, text: 'print("Well done")' },
      { spaces: 2, text: '`x = 1`' }, { spaces: 4, text: 'print(x)' }, { spaces: 0, text: 'print("Bye")' },
    ])
    expect(putInOrderInput.safeParse({ prompt: 'Build it.', items: ['a', 'b', '   '].map((label, n) => ({ id: `${n}`, label })) }).success).toBe(false)
  })

  it('says the first thing in an order that cannot be, and where it stands', () => {
    const order = (...labels: string[]) => putInOrderInput.parse({ prompt: 'Order it.', items: labels.map((label, i) => ({ id: `${i}`, label })) })
    const rain = order('The sun warms the sea', 'Water rises', 'It rains')
    expect(firstWrong(rain, ['0', '1', '2'])).toBeNull()
    expect(firstWrong(rain, ['0', '2', '1'])).toEqual({ note: '"Water rises" comes before "It rains".', places: [1, 2] })
    const code = order('`if a > 1:`', '    `print("Yes")`', '`else:`', '    `print("No")`')
    expect(firstWrong(code, ['1', '0', '3', '2'])).toEqual({ note: 'Line 1 is pushed in, so it belongs under a line that ends with a colon.', places: [0] })
    expect(firstWrong(code, ['0', '2', '1', '3'])).toEqual({ note: 'Line 1 ends with a colon, so the line under it has to be pushed in.', places: [0, 1] })
    expect(firstWrong(code, ['2', '1', '0', '3'])).toEqual({ note: '`print("Yes")` comes before `else:`.', places: [0, 1] })
  })

  it('says of one wrong pair what its hint says, or else which two do not go together', () => {
    const { judge } = matchPairsType.question!
    const pairs = (...hints: (string | undefined)[]) => matchPairsInput.parse({ prompt: 'Match them.', pairs: ['a', 'b', 'c'].map((id, n) => ({ id, left: `Left ${id}`, right: `Right ${id}`, ...(hints[n] ? { hint: hints[n] } : {}) })) })
    const plain = pairs()
    expect(judge(plain, { a: 'b', b: 'a', c: 'c' })).toEqual({ outcome: 'wrong', note: '"Left a" does not go with "Right b".' })
    expect(judge(plain, { a: 'a', b: 'c', c: 'b' })).toEqual({ outcome: 'wrong', note: '"Left b" does not go with "Right c".' })
    expect(judge(plain, { a: 'a', b: 'b', c: 'c' })).toEqual({ outcome: 'right' })
    const some = pairs(undefined, 'Look at b.', 'Look at c.')
    expect(judge(some, { a: 'b', b: 'c', c: 'a' })?.note).toBe('Look at b.')
    expect(pairToldOf(some, { a: 'b', b: 'c', c: 'a' })).toBe('b')
    expect(judge(some, { a: 'c', b: 'b', c: 'a' })?.note).toBe('Look at c.')
    expect(pairToldOf(some, { a: 'a', b: 'b', c: 'c' })).toBeUndefined()
    const long = matchPairsInput.parse({ ...plain, pairs: [{ id: 'a', left: 'word '.repeat(31).trim(), right: '$x^2$' }, ...plain.pairs.slice(1)] })
    expect(judge(long, { a: 'b', b: 'a', c: 'c' })?.note!.length).toBeLessThan(100)
    expect(judge(long, { a: 'c', b: 'a', c: 'b' })?.note).toMatch(/\.\.\." does not go with "Right c"\.$/)
    expect(judge(long, { a: 'a', b: 'c', c: 'b' })?.note).toBe('"Left b" does not go with "Right c".')
  })

  it('shuffles put-in-order without ever showing the right order', () => {
    const order = putInOrderType.example
    const right = order.items.map(item => item.id)
    expect(shuffled(order, 4)).toEqual(shuffled(order, 4))
    for (let seed = -20; seed < 300; seed++) {
      const mixed = shuffled(order, seed)
      expect([...mixed].sort()).toEqual([...right].sort())
      expect(mixed).not.toEqual(right)
    }
  })

  it('refuses pairs that share a side, and a choose-many that marks every choice', () => {
    const base = course()
    base.lessons[0]!.pages.push({
      id: 'pairs',
      kind: 'match-pairs',
      input: {
        prompt: 'Match them.',
        pairs: [
          { id: 'a', left: 'Same', right: '1' },
          { id: 'b', left: 'Same', right: '2' },
          { id: 'c', left: 'Other', right: '3' },
        ],
        why: 'Because the sides differ.',
      },
    })
    const pairs = checkCourse(base, lessonTypes)
    expect(pairs.ok).toBe(false)
    if (!pairs.ok) expect(pairs.problems[0]!.message).toMatch(/same words on the left/)

    base.lessons[0]!.pages[2]!.input = {
      prompt: 'Which are even?',
      choices: [
        { id: 'two', label: '2' },
        { id: 'three', label: '3' },
        { id: 'four', label: '4' },
      ],
      answers: ['two', 'three', 'four'],
      why: 'Not all of them.',
    }
    base.lessons[0]!.pages[2]!.kind = 'choose-many'
    const every = checkCourse(base, lessonTypes)
    expect(every.ok).toBe(false)
    if (!every.ok) expect(every.problems.map(problem => problem.message).join(' ')).toMatch(/Leave at least one choice out/)
  })

  it('warns when why is missing, and still opens the course', () => {
    const old = course()
    const input = old.lessons[0]!.pages[1]!.input as { why?: string }
    delete input.why
    const result = checkCourse(old, lessonTypes)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.warnings).toEqual([
      { at: 'lessons[0].pages[1].input.why', code: 'missing-why', fix: 'Add a sentence explaining the answer in why.',
        message: 'Add "why": one sentence the learner reads after answering.' },
    ])

    const fresh = course()
    expect(checkCourse(fresh, lessonTypes).warnings).toEqual([])
  })
})

describe('task lines', () => {
  it('uses the page line when it has one, and the kind line otherwise', () => {
    const page = course().lessons[0]!.pages[1]!
    expect(taskOf(page, lessonTypes)).toBe('Choose the right answer')
    expect(taskOf({ ...page, task: 'Pick the slope' }, lessonTypes)).toBe('Pick the slope')
    const all = courseLessonTypes()
    expect(taskOf({ kind: 'match-pairs' }, all)).toBe('Match the pairs')
    expect(taskOf({ kind: 'put-in-order' }, all)).toBe('Put these in order')
    expect(taskOf({ kind: 'choose-many' }, all)).toBe('Choose all that apply')
    expect(taskOf({ kind: 'keypad' }, all)).toBe('Type the number')
    expect(taskOf({ kind: 'build-from-tiles' }, all)).toBe('Build the expression')
  })

  it('sets a task line on a page, and undo clears it', () => {
    const before = course()
    const set = applyOp(
      before,
      { op: 'page.set', args: { lessonId: 'rise', pageId: 'read', task: 'Read the idea', input: { body: 'Slope is rise over run.' } } },
      lessonTypes,
    )
    expect(set.ok).toBe(true)
    if (!set.ok) return
    expect(set.course.lessons[0]!.pages[0]!.task).toBe('Read the idea')
    const back = applyOp(set.course, set.undo, lessonTypes)
    expect(back.ok && back.course).toEqual(before)

    const tooLong = applyOp(
      before,
      { op: 'page.set', args: { lessonId: 'rise', pageId: 'read', task: 'x'.repeat(61), input: { body: 'Slope is rise over run.' } } },
      lessonTypes,
    )
    expect(tooLong.ok).toBe(false)
    if (!tooLong.ok) expect(tooLong.fix).toMatch(/at most 60 characters/)
  })
})

it('takes any order of a program that does the same', () => {
  const right = (labels: string[], order: number[]) => judgeOrder({ prompt: 'Build it.', items: labels.map((label, n) => ({ id: `${n}`, label })) }, order.map(String)).right
  const greets = ['`print("Hello")`', '`player = "Mia"`', '`print(player)`']
  expect(right(greets, [1, 0, 2])).toBe(true)
  expect(right(greets, [0, 2, 1])).toBe(false)
  expect(right(greets, [1, 2, 0])).toBe(false)
  // An f-string shows what is stored, and `input` shows its question, so neither may move.
  expect(right(['`who = "Max"`', '`print(f"Go, {who}!")`', '`print("Bye")`'], [1, 0, 2])).toBe(false)
  expect(right(['`print("Hello")`', '`pet = input("Name? ")`', '`print(pet)`'], [1, 0, 2])).toBe(false)
})

describe('a sentence whose gaps have words of their own', () => {
  const q = fillGapsType.input.parse({ prompt: 'What does the chart say?', text: 'Sales ___ until ___, then they ___ below Monday.', answers: ['rose', 'Wed', 'fell'], instead: [['fell'], ['Mon'], ['rose']] })
  const rules = fillGapsType.question!
  const id = (says: string, only: number) => gapTiles(q).find(tile => tile.says === says && tile.only === only)!.id
  const right = [id('rose', 0), id('Wed', 1), id('fell', 2)]

  it('takes a word only in its own gap', () => {
    expect(rules.valid!(q, right)).toBe(true)
    expect(rules.valid!(q, [id('rose', 2), id('Wed', 1), null])).toBe(false)
    expect(rules.act!(q, [null, null, null], { action: 'place', tile: id('rose', 2), space: '1' })).toMatchObject({ ok: false, fix: expect.stringContaining('gap 3') })
    expect(rules.judge(q, rules.reveal!(q, right))).toEqual({ outcome: 'right' })
  })
  it('says the wrong part of the sentence back', () => {
    expect(rules.judge(q, [id('rose', 0), id('Wed', 1), id('rose', 2)])).toMatchObject({ outcome: 'wrong', note: '"then they rose below Monday"? That is not so.' })
  })
  it('never calls a true sentence untrue: two words changed at once may say the same the other way round', () => {
    const cities = fillGapsType.input.parse({ prompt: 'Which is colder?', text: '___ is ___ than ___.', answers: ['Oslo', 'colder', 'Rome'], instead: [['Rome'], ['warmer'], ['Oslo']] })
    const put = (...words: string[]) => words.map((says, only) => gapTiles(cities).find(tile => tile.says === says && tile.only === only)!.id)
    expect(rules.judge(cities, put('Rome', 'warmer', 'Oslo'))).toMatchObject({ outcome: 'wrong', note: 'Gaps 1, 2 and 3 are not right yet.' })
    expect(rules.judge(cities, put('Oslo', 'warmer', 'Rome'))).toMatchObject({ outcome: 'wrong', note: '"Oslo is warmer than Rome"? That is not so.' })
  })
  it('tells the page beforehand all that it can say back', () => {
    const all = rules.everyNote!(q)
    for (const only of [0, 1, 2]) {
      const put = right.map((one, at) => (at === only ? gapTiles(q).find(tile => tile.only === at && tile.id !== one)!.id : one))
      expect(Math.max(...all.map(note => note.length))).toBeGreaterThanOrEqual(rules.judge(q, put)!.note!.length)
    }
  })
  it('needs one list for each gap, and no shared tiles beside them', () => {
    expect(fillGapsType.input.safeParse({ ...q, instead: [['fell']] }).success).toBe(false)
    expect(fillGapsType.input.safeParse({ ...q, extra: ['stayed'] }).success).toBe(false)
  })
})

describe('the lines of a program put in order', () => {
  const said = (...labels: string[]) => putInOrderInput.parse({ prompt: 'Put them in order.', items: labels.map((label, i) => ({ id: `i${i}`, label })) }).items.map(item => item.label)

  it('are code, also where they were sent as plain words, and keep the spaces before them', () => {
    expect(said('total = 0', 'for mark in marks:', '    total = total + mark', 'print(total)')).toEqual(['`total = 0`', '`for mark in marks:`', '`    total = total + mark`', '`print(total)`'])
    expect(said('`total = 0`', '`total = 1`', '`print(total)`')).toEqual(['`total = 0`', '`total = 1`', '`print(total)`'])
  })

  it('are not sentences, steps of a sum, or a mix', () => {
    for (const labels of [['x = 6', '3x = 18', 'x = 7'], ['Open the door', 'for a while, wait:', 'print(a)'], ['Interphase', 'Prophase', 'Metaphase']]) expect(said(...labels)).toEqual(labels)
  })
})
