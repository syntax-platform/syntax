import { expect, it } from 'vitest'
import { publicCheck, publicFixes } from '../src/publicCheck.js'

const site = 'https://syntax.test'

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
  expect(publicCheck({ body }, site)).toEqual([])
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

it('allows Syntax links and checked pictures, and checks every other link', () => {
  const picture = 'https://pictures.test/mountain.png'
  const before = [{ picture, alt: 'Mountain' }]
  expect(publicCheck({ lessons: [{ pages: [{ before }] }], body: site + '/#/home' }, site)).toEqual([])
  for (const body of ['Visit example.org.', 'example.dev/docs', 'example.co.uk', 'www.example.test', '//external.test', site + '.other.test', 'https://outside.test/'])
    expect(publicCheck({ body }, site)[0]?.code).toBe('public-link')
  expect(publicCheck({ picture }, site)[0]?.code).toBe('public-link')
  before[0]!.alt = 'Visit outside.org'
  expect(publicCheck({ lessons: [{ pages: [{ before }] }] }, site)[0]?.at).toBe('lessons[0].pages[0].before[0].alt')
})

it('reads a code comment as a comment, and a package name in code as code, but still checks addresses in code', () => {
  const code = '// Main.java\nimport java.io.*;\nScanner in = new Scanner(System.in);\nSystem.out.println(x); // 13'
  expect(publicCheck({ before: [{ figure: { type: 'code', code } }], body: 'Everything after // on a line is a comment.' }, site)).toEqual([])
  for (const address of ['// see https://outside.test/', 'url = "//outside.test/x"', '// www.outside.test'])
    expect(publicCheck({ figure: { type: 'code', code: address } }, site)[0]?.code).toBe('public-link')
  expect(publicCheck({ body: 'Connect it to the keyboard: new Scanner(System.in)' }, site)).toEqual([])
  expect(publicCheck({ body: 'Read about java.io at example.org' }, site)[0]?.code).toBe('public-link')
  expect(publicCheck({ body: 'Download it (from oracle.com).' }, site)[0]?.code).toBe('public-link')
})

it('limits posts to 500 characters without shortening lesson text', () => {
  const post = 'a'.repeat(500)
  expect(publicCheck({ post, body: post + 'b' })).toEqual([])
  expect(publicCheck({ post: post + 'b' })[0]?.code).toBe('public-post')
})
