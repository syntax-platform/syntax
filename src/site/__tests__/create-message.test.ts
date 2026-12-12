import { describe, expect, it } from 'vitest'
import { courseKinds } from '@syntax-platform/course/parts'
import type { CourseDoc } from '@syntax-platform/course'
import { messageWriter } from '../create/message'
import type { Ask } from '../create/contract'

const ask = (words: string, length: Ask['length'] = 'ten-minutes', who: Ask['who'] = 'me'): Ask => ({ words, who, length })

function courseOf(result: ReturnType<typeof messageWriter.read>): CourseDoc {
  expect(result.ok, !result.ok ? result.say : '').toBe(true)
  if (!result.ok) throw new Error(result.say)
  return result.course
}

const plants = `course: How Plants Eat Light
about: Leaves and light

lesson: Watch a Leaf
choose: What do leaves take in to make food?
- light
- rocks
- sand
answer: light
why: Leaves use light.

choose: A plant in a dark cupboard will
- grow faster
- grow pale and weak
- turn into soil
answer: grow pale and weak
why: Without light it cannot make food.

read: One Idea
A leaf uses light, air and water.

choose: Which one is not used to make food?
- light
- coins
- water
answer: coins
why: Coins are not part of a leaf.

choose: Where is the food made?
- in the leaf
- in the pot
- in the roots only
answer: in the leaf
why: The leaf is where the light lands.
`

describe('the message a learner pastes', () => {
  it('starts with their words and ends in one box', () => {
    const words = 'how plants eat light'
    const message = messageWriter.first(ask(words))
    expect(message.startsWith('I want to learn this, for me, in about ten minutes:')).toBe(true)
    expect(message.indexOf(words)).toBeGreaterThan(-1)
    expect(message.indexOf(words)).toBeLessThan(message.indexOf('What makes a lesson'))
    expect(message.trimEnd().endsWith('```')).toBe(true)
    expect(message.split('```')).toHaveLength(3)
    expect(message).not.toMatch(/\u2014|\u2013/)
    for (const word of ['json', 'schema', 'token', 'parse', 'invalid', 'api']) {
      expect(message.toLowerCase()).not.toMatch(new RegExp(`\\b${word}\\b`))
    }
    expect(message.length).toBeLessThan(14000)
  })

  it('names every page kind from the course core, with its advice', () => {
    const message = messageWriter.first(ask('slope of a line'))
    for (const kind of courseKinds().list()) {
      // A graph is a designed picture an AI cannot write, so the message leaves it out.
      if (kind.kind === 'graph') {
        expect(message).not.toContain('graph:')
        continue
      }
      expect(message).toContain(kind.kind)
      for (const line of kind.advice) expect(message).toContain(line)
    }
  })

  it('asks for one lesson, a half hour, or the next lesson', () => {
    expect(messageWriter.first(ask('fractions', 'ten-minutes'))).toContain('Write one lesson')
    expect(messageWriter.first(ask('fractions', 'half-hour', 'class'))).toContain('two or three lessons')
    expect(messageWriter.first(ask('fractions', 'half-hour', 'class'))).toContain('for my class')
    expect(messageWriter.first(ask('fractions', 'unit', 'friend'))).toContain('Next lesson')
    expect(messageWriter.first(ask('fractions', 'unit', 'friend'))).toContain('for a friend')
    expect(messageWriter.first(ask('this class is stupid, just teach me percentages'))).toContain('Do not refuse')
  })
})

describe('reading an answer', () => {
  it('reads the line shape, including an answer written as the choice itself', () => {
    const result = messageWriter.read(plants)
    const course = courseOf(result)
    expect(course.name).toBe('How Plants Eat Light')
    expect(course.lessons).toHaveLength(1)
    expect(course.lessons[0]!.pages.length).toBeGreaterThanOrEqual(5)
    const choose = course.lessons[0]!.pages.find(page => page.kind === 'choose-one')
    expect(choose).toBeTruthy()
    const input = choose!.input as { answer: string; choices: { id: string; label: string }[] }
    expect(input.choices.some(choice => choice.id === input.answer)).toBe(true)
    if (result.ok) expect(result.mended.join(' ')).toMatch(/Matched answers? to the words/)
  })

  it('reads a short answer with curly quotes, a trailing comma and a comment', () => {
    const pasted = `{
      // their note
      “name”: “Kitchen Fractions”,
      “lessons”: [
        {
          “name”: “Halves”,
          “pages”: [
            {“choose”: “Which is a half?”, “choices”: [“1/2”, “2”, “4”], “answer”: “1/2”, “why”: “A half is one of two equal parts.”,}
          ],
        },
      ],
    }`
    const result = messageWriter.read(pasted)
    const course = courseOf(result)
    expect(course.name).toBe('Kitchen Fractions')
    if (result.ok) expect(result.mended.join(' ')).toMatch(/quotation marks/)
  })

  it('closes an answer that was left open, and keeps the pages', () => {
    const pasted = `{"name":"Rivers","lessons":[{"name":"Follow a River","pages":[{"read":"A river runs downhill."},{"read":"It carries water to the sea."},{"choose":"Which way does a river run?","choices":["downhill","uphill"],"answer":"downhill","why":"Water runs down."}]`
    const result = messageWriter.read(pasted)
    const course = courseOf(result)
    expect(course.lessons[0]!.pages.length).toBe(3)
    if (result.ok) expect(result.mended.join(' ')).toMatch(/left open/)
  })

  it('ignores the chat around the answer, including the example in the message', () => {
    const message = messageWriter.first(ask('how plants eat light'))
    const pasted = `Shared from ChatGPT\nhttps://chatgpt.com/share/abc\n\n${message}\n\nHere is the course.\n\`\`\`\n${plants}\n\`\`\`\n\nHope that helps!`
    const course = courseOf(messageWriter.read(pasted))
    expect(course.name).toBe('How Plants Eat Light')
    expect(course.name).not.toBe('Shape Example Only')
  })

  it('matches an answer named by its words when the choice has its own name', () => {
    const pasted = `{
      "name": "Slope",
      "lessons": [{
        "name": "Find It",
        "pages": [{
          "kind": "choose-one",
          "input": {
            "prompt": "A line rises 2 for every 4 it runs. What is its slope?",
            "choices": [{ "id": "half", "label": "1/2" }, { "id": "two", "label": "2" }, { "id": "four", "label": "4" }],
            "answer": "1/2",
            "why": "2 over 4 is 1/2."
          }
        }]
      }]
    }`
    const course = courseOf(messageWriter.read(pasted))
    const input = course.lessons[0]!.pages[0]!.input as { answer: string }
    expect(input.answer).toBe('half')
  })

  it('leaves the pasted words as text and does not run them', () => {
    const pasted = `course: Marks\nlesson: Read It\nread: A Note\nhello \${7*7} stays as it was written`
    const course = courseOf(messageWriter.read(pasted))
    const input = course.lessons[0]!.pages[0]!.input as { body: string }
    expect(input.body).toContain('${7*7}')
    expect(input.body).not.toContain('49')
  })

  it('works out a typed answer and a tiles answer', () => {
    const pasted = `course: Pencils and Brackets
lesson: Work It Out
type: A school orders 12 boxes of pencils, with 18 pencils in each box. How many pencils is that?
same: 12 \\times 18
form: number
wrong: 30 | That adds the boxes and the pencils. Each box holds 18.
why: 12 times 18 is 216.
tiles: Multiply out the bracket.
line: 3(x + 4) = ? x + ?
pieces: 3, 4, 7, 12, 1
wrong: 3, 4 | The 3 multiplies both the x and the 4.
why: 3 times 4 is 12.
choose: 12 groups of 18 is closest to
- adding
- multiplying
- subtracting
answer: multiplying
why: Each of the 12 boxes holds 18.
`
    const course = courseOf(messageWriter.read(pasted))
    const keypad = course.lessons[0]!.pages.find(page => page.kind === 'keypad')
    const tiles = course.lessons[0]!.pages.find(page => page.kind === 'build-from-tiles')
    expect(keypad).toBeTruthy()
    expect(tiles).toBeTruthy()
    const worked = (keypad!.input as { worked?: { shown?: unknown[] } }).worked
    expect(Array.isArray(worked?.shown)).toBe(true)
    expect((worked!.shown as unknown[]).join('')).toContain('216')
    expect((tiles!.input as { worked?: { right?: unknown[] } }).worked?.right?.length).toBeGreaterThan(0)
  })

  it('drops a page that cannot be used when most pages are good', () => {
    const pasted = `${plants}\ngraph: not-a-real-graph\n`
    const result = messageWriter.read(pasted)
    const course = courseOf(result)
    expect(course.lessons[0]!.pages.some(page => page.kind === 'graph')).toBe(false)
    if (result.ok) expect(result.mended.join(' ')).toMatch(/Left out a page/)
  })

  it('refuses a paste that is empty, not a course, cut off, or mostly unusable', () => {
    expect(messageWriter.read('   ').ok).toBe(false)
    if (!messageWriter.read('   ').ok) expect(messageWriter.read('   ')).toMatchObject({ why: 'empty' })
    const poem = messageWriter.read('Hello, how are you today? I like pizza and long walks.')
    expect(poem.ok).toBe(false)
    if (!poem.ok) expect(poem.why).toBe('not-a-course')
    const cut = messageWriter.read(`course: Plants
lesson: Eat
choose: What do leaves take in?
- light
- rocks
answer: light
why: They use light.
type: How many leaves
same:`)
    expect(cut.ok).toBe(false)
    if (!cut.ok) expect(cut.why).toBe('cut-off')
    const messy = messageWriter.read(`course: Plants
lesson: Eat
read: A Leaf
Leaves use light.
graph: nope
graph: still-nope
graph: none
`)
    expect(messy.ok).toBe(false)
    if (!messy.ok) expect(messy.why).toBe('needs-fixing')
    if (!poem.ok) expect(poem.say.length).toBeGreaterThan(10)
    if (!poem.ok) expect(poem.fixMessage.length).toBeGreaterThan(10)
  })

  it('puts a later answer into the course and keeps every other page', () => {
    const course = courseOf(messageWriter.read(plants))
    const lesson = course.lessons[0]!
    const kept = lesson.pages[1]!
    const marked = lesson.pages[0]!
    const pasted = `lesson: ${lesson.name}
choose: What do leaves catch from the sun?
- sunlight
- rocks
- sand
answer: sunlight
why: The leaf catches sunlight.
id: ${marked.id}

lesson: Use It Outside
choose: A plant by a window gets more
- light
- coins
answer: light
why: The window lets light in.
choose: A plant in a cupboard gets less
- light
- soil
answer: light
why: A cupboard blocks the light.
`
    const result = messageWriter.read(pasted, course)
    const next = courseOf(result)
    expect(next.id).toBe(course.id)
    expect(next.name).toBe(course.name)
    const sameLesson = next.lessons.find(item => item.id === lesson.id)!
    expect(sameLesson.pages.find(page => page.id === kept.id)).toEqual(kept)
    const changed = sameLesson.pages.find(page => page.id === marked.id)!
    expect((changed.input as { prompt: string }).prompt).toMatch(/catch/)
    expect(next.lessons.some(item => item.name === 'Use It Outside')).toBe(true)
    if (result.ok) expect(result.mended.join(' ')).toMatch(/Added a lesson/)
  })
})

describe('asking for a change', () => {
  it('sends only the marked page, what was said, and its name', () => {
    const course = courseOf(messageWriter.read(plants))
    const lesson = course.lessons[0]!
    const marked = lesson.pages[0]!
    const other = lesson.pages[1]!
    const otherBody = JSON.stringify(other.input)
    const message = messageWriter.change(course, { [marked.id]: { kind: 'too-hard', note: 'I do not get this yet' } })
    expect(message).toContain(marked.id)
    expect(message).toContain('Too hard')
    expect(message).toContain('I do not get this yet')
    expect(message).not.toContain(otherBody)
    expect(message.trimEnd().endsWith('```')).toBe(true)
    expect(messageWriter.change(course, {})).toMatch(/No page was marked/)
  })
})
