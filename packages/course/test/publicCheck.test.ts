import { expect, it } from 'vitest'
import { publicCheck, publicFixes } from '../src/publicCheck.js'

const site = 'https://syntax.test'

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
  for (const body of ['Visit example.org.', 'www.example.org', '//external.test', site + '.other.test', 'https://outside.test/'])
    expect(publicCheck({ body }, site)[0]?.code).toBe('public-link')
  expect(publicCheck({ picture }, site)[0]?.code).toBe('public-link')
  before[0]!.alt = 'Visit outside.test'
  expect(publicCheck({ lessons: [{ pages: [{ before }] }] }, site)[0]?.at).toBe('lessons[0].pages[0].before[0].alt')
})

it('limits posts to 500 characters without shortening lesson text', () => {
  const post = 'a'.repeat(500)
  expect(publicCheck({ post, body: post + 'b' })).toEqual([])
  expect(publicCheck({ post: post + 'b' })[0]?.code).toBe('public-post')
})
