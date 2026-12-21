import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { renderSkillFiles } from '../scripts/skills.mjs'
import { courseKinds } from '../src/parts/index.js'
import { readSkill, SKILLS } from '../src/skills.js'
import { SKILL_FILES } from '../src/skillFiles.js'

const size = (text: string) => Buffer.byteLength(text, 'utf8')

it('keeps src/skillFiles.ts as skills/ says: run `npm run skills` after changing a skill', () => {
  expect(readFileSync(new URL('../src/skillFiles.ts', import.meta.url), 'utf8')).toBe(renderSkillFiles())
})

it('has the three skills, each named for its folder with a description a host can show', () => {
  expect(SKILLS.map(skill => skill.name)).toEqual(['make-a-course', 'start-here', 'write-pages'])
  for (const skill of SKILLS) {
    expect(skill.text.startsWith(`---\nname: ${skill.name}\ndescription: `)).toBe(true)
    expect(skill.description.length).toBeGreaterThan(40)
    expect(skill.description.length).toBeLessThan(400)
  }
})

it('stays inside the sizes of the blueprint (mcp-extension.md section 7)', () => {
  const limit: Record<string, number> = { 'start-here': 3200, 'make-a-course': 4096, 'write-pages': 4096 }
  for (const skill of SKILLS) {
    expect(size(skill.text), skill.name).toBeLessThan(limit[skill.name]!)
    for (const file of skill.files) {
      const text = readSkill(skill.name, file)!
      expect(size(text), `${skill.name}/${file}`).toBeLessThan(file.startsWith('kinds/') ? 3000 : 3200)
    }
  }
  // A first lesson reads start-here, make-a-course with scope and plan, write-pages with course-voice, and three kinds.
  const first = [readSkill('start-here'), readSkill('make-a-course'), readSkill('make-a-course', 'scope'), readSkill('make-a-course', 'plan'),
    readSkill('write-pages'), readSkill('write-pages', 'course-voice'), readSkill('write-pages', 'kinds/text'), readSkill('write-pages', 'kinds/choose-one'),
    readSkill('write-pages', 'kinds/keypad')]
  expect(first.reduce((total, text) => total + size(text!), 0)).toBeLessThan(26_000)
})

it('has a file for every page kind, with the fields and example of the kind itself', () => {
  const names = courseKinds().names()
  expect(SKILLS.find(skill => skill.name === 'write-pages')!.files.filter(file => file.startsWith('kinds/')).sort())
    .toEqual(names.map(name => `kinds/${name}`).sort())
  const plot = readSkill('write-pages', 'kinds/plot')!
  expect(plot).toMatch(/\*\*Fields of `input`:\*\* `prompt` \(up to 400 characters\)/)
  expect(plot).toMatch(/"sliders"/)
  expect(readSkill('write-pages', 'kinds/keypad')).not.toMatch(/"worked"/)
})

it('names only files that exist, in the words read_skill takes', () => {
  for (const skill of SKILLS) {
    const named = [...skill.text.matchAll(/read `([a-z-]+)`|file `([a-z/-]+)`|Read `([a-z/-]+)`/g)].map(match => match[1] ?? match[2] ?? match[3])
    for (const name of named) {
      const exists = SKILLS.some(other => other.name === name || other.files.includes(name!)) || name === "kinds/<kind>"
      expect(exists, `${skill.name} names ${name}`).toBe(true)
    }
  }
})

it('uses no dash as punctuation and no tool of the old MCP', () => {
  for (const file of SKILL_FILES) {
    expect(file.text, file.path).not.toMatch(/[\u2014\u2013]/)
    expect(file.text, file.path).not.toMatch(/\b(list_kinds|read_kind|read_outline|read_lesson|check_course|guide|undo_run|read_session|ask_to_publish)\b/)
  }
})

it('says what there is when a skill or a file is not found', () => {
  expect(readSkill('nope')).toBeNull()
  expect(readSkill('make-a-course', 'nope')).toBeNull()
})
