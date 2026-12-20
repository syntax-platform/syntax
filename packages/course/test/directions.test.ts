import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
// @ts-expect-error The generator is plain JavaScript.
import { renderDirections, toolSections } from '../scripts/directions.mjs'
import { ACTIONS } from '../src/actions.js'
import { SKILLS } from '../src/directions.js'

it('keeps src/directions.ts as the directions folder says: run `npm run directions` after changing it', () => {
  expect(readFileSync(new URL('../src/directions.ts', import.meta.url), 'utf8')).toBe(renderDirections())
})

it('describes every tool in directions/tools.md, and nothing that is not a tool', () => {
  const sections = toolSections(readFileSync(new URL('../directions/tools.md', import.meta.url), 'utf8'))
  expect(Object.keys(sections).sort()).toEqual(Object.keys(ACTIONS).sort())
  for (const [name, text] of Object.entries(sections)) expect(text, name).not.toBe('')
})

it('ships the make-a-course skill in the Agent Skills format', () => {
  const skill = SKILLS.find(s => s.name === 'make-a-course')!
  expect(skill.description.length).toBeLessThan(1024)
  expect(skill.text.startsWith('---\nname: make-a-course\n')).toBe(true)
  expect(skill.body).toMatch(/ask_to_publish/)
  expect(skill.body).toMatch(/syntax-course check/)
  expect(skill.body).not.toMatch(/\u2014/)
})
