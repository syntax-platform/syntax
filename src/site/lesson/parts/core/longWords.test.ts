import { expect, it } from 'vitest'
import { softened } from './longWords'

const seen = (label: string) => softened(label).replaceAll('\u00ad', '-')

it('lets a very long word break between syllables, and keeps every letter', () => {
  expect(seen('die Geschwindigkeitsbegrenzung')).toContain('-')
  expect(seen('die Geschwindigkeitsbegrenzung')).toMatch(/^die \S{4,}/)
  expect(softened('die Geschwindigkeitsbegrenzung').replaceAll('\u00ad', '')).toBe('die Geschwindigkeitsbegrenzung')
  for (const part of seen('Geschwindigkeitsbegrenzung').split('-')) expect(part).toMatch(/[aeiou]/)
})

it('breaks only the very longest in a wide card', () => {
  expect(softened('Sri Jayawardenepura Kotte', 'wide')).toBe('Sri Jayawardenepura Kotte')
  expect(softened('Geschwindigkeitsbegrenzung', 'wide')).toContain('\u00ad')
})

it('leaves ordinary words, maths and code alone', () => {
  for (const label of ['Kazakhstan', '$\\frac{numeratoraboveall}{2}$', '`someveryveryverylongname`']) expect(softened(label)).toBe(label)
})
