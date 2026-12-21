import { expect, it } from 'vitest'
import { publicCheck, publicFixes } from '../src/publicCheck.js'


it.each([
  'Earth radius is 6371000 m.',
  'A year is 31 536 000 seconds.',
  'x = 1234567',
  'Dates like 2026-12-13.',
  'Use Math.sqrt(x) here.',
  'Call items.length to count.',
  'console.log(total)',
  'Read the file notes.md first.',
  'Run server.dev() locally.',
  'A billion is 1 000 000 000.',
])('allows lesson text "%s"', body => {
  expect(publicCheck({ body })).toEqual([])
})

it.each(['+442071234567', '+44 20 7123 4567', '(416) 555-0123', '416 555 0123', '416-555-0123', '555-0123'])(
  'refuses a phone number shaped like %s', teacher => {
    expect(publicCheck({ teacher })[0]?.code).toBe('public-phone')
  },
)

it('names private details and the exact fields to fix', () => {
  expect(publicCheck({ body: 'Use 3.14159265 for this estimate.' })).toEqual([])
  expect(publicCheck({ teacherName: 'Alex 416.555.0123' })[0]?.code).toBe('public-phone')
  const problems = publicCheck({
    teacher: 'Call +1 (416) 555-0123',
    lessons: [{ pages: [{ input: { choices: [{ label: 'Try ann@example.org' }] } }] }],
  })
  expect(problems).toEqual([
    expect.objectContaining({ at: 'teacher', code: 'public-phone', fix: publicFixes['public-phone'] }),
    expect.objectContaining({ at: 'lessons[0].pages[0].input.choices[0].label', code: 'public-email', fix: publicFixes['public-email'] }),
  ])
})

it('checks names separately from lesson prose', () => {
  for (const name of ['Official Maths', 'School VERIFIED', '\u2713 Alex', 'Alex \u2705', 'Alex \u2611'])
    expect(publicCheck({ name })[0]?.code).toBe('public-name')
  expect(publicCheck({ author: 'Verified' })[0]?.code).toBe('public-name')
  expect(publicCheck({ name: 'Unofficial course', body: 'Have you verified your answer?' })).toEqual([])
})

it('leaves addresses alone: lesson text is never a link a learner can press', () => {
  for (const body of ['Visit example.org.', 'Download it (from oracle.com).', 'https://outside.test/', 'www.example.test', '// Main.java'])
    expect(publicCheck({ body })).toEqual([])
  const code = '// see https://outside.test/\nimport java.io.*;\nScanner in = new Scanner(System.in);'
  expect(publicCheck({ before: [{ figure: { type: 'code', code } }] })).toEqual([])
})

it('names the lesson, the page and the words of each refusal', () => {
  const doc = { lessons: [{ name: 'Loops', pages: [{ text: 'Done? Write to me.' }, { text: 'Stuck? Ring 555-123-4567 any time after school.' }] }] }
  const [problem] = publicCheck(doc)
  expect(problem?.at).toBe('lessons[0].pages[1].text')
  expect(problem?.message).toBe('Lesson 1 "Loops", page 2: "Stuck? Ring 555-123-4567 any time after..." looks like a phone number.')
  expect(problem?.fix).toBe('Remove the phone number before publishing.')
})

it('limits posts to 500 characters without shortening lesson text', () => {
  const post = 'a'.repeat(500)
  expect(publicCheck({ post, body: post + 'b' })).toEqual([])
  expect(publicCheck({ post: post + 'b' })[0]?.code).toBe('public-post')
})
