import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
// @ts-expect-error The generator is plain JavaScript.
import { renderDirections, toolSections } from '../scripts/directions.mjs'
import { ACTIONS } from '../src/actions.js'
import { OPEN_NAMES } from '../src/course-types.js'
import { DOES, INSTRUCTIONS, SKILLS } from '../src/directions.js'

it('keeps src/directions.ts as the directions folder says: run `npm run directions` after changing it', () => {
  expect(readFileSync(new URL('../src/directions.ts', import.meta.url), 'utf8')).toBe(renderDirections())
})

it('describes every tool in directions/tools.md, and nothing that is not a tool', () => {
  const sections = toolSections(readFileSync(new URL('../directions/tools.md', import.meta.url), 'utf8'))
  expect(Object.keys(sections).sort()).toEqual(Object.keys(ACTIONS).sort())
  for (const [name, text] of Object.entries(sections)) expect(text, name).not.toBe('')
})

it('ships the skills in the Agent Skills format', () => {
  const names = SKILLS.map(skill => skill.name)
  expect(names[0]).toBe('make-a-course')
  // The main skill opens the others, and never one that is not there.
  const opened = [...SKILLS[0]!.body.matchAll(/`([a-z]+(?:-[a-z]+)+)`/g)].map(match => match[1]!).filter(name => !name.startsWith('choose'))
  expect(names).toEqual(expect.arrayContaining(opened))
  for (const { name, description, text, body } of SKILLS) {
    expect(text.startsWith(`---\nname: ${name}\n`), name).toBe(true)
    expect(description, name).toMatch(/Use /)
    expect(description.length, name).toBeLessThan(1024)
    expect(body.length, `${name} is short enough to read in the middle of a job`).toBeLessThan(5000)
    expect(body, name).not.toMatch(/\u2014/)
  }
})

it('says which types of course can be made as the list of open types has them', () => {
  const says = `${OPEN_NAMES} can be made now`
  expect(SKILLS.find(({ name }) => name === 'make-a-course')!.text).toContain(`Only these can be made now: ${OPEN_NAMES}.`)
  expect(DOES.plan_course).toContain(says)
  expect(INSTRUCTIONS).toContain(says)
})
