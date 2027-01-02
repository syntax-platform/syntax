// Every file of guidance/ is read here, and what is wrong with one is said in words that somebody who writes no code can act on.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { it } from 'node:test'
import { ALL_OFFERED, LEVELS, typesFor } from '@syntax-platform/course'
import { ACTIONS } from '@syntax-platform/course/actions'
import { closedPlan } from '@syntax-platform/course/plan'
import { APP_NAMES } from '../src/apps.ts'
import { ASKING, BEFORE_YOU_SEND, CORE, COURSE_CLIMBS, COURSE_OPENS, DOES, HOW_TO_WRITE, INSTRUCTIONS, LEVEL_NOTES, PROVIDERS, PUBLISHING, readSubject, SECOND_LOOK, SUBJECTS, SUBJECTS_SAID, subjectOf, topicsFor } from '../src/guidance.ts'

const file = (path: string) => readFileSync(new URL(`../guidance/${path}`, import.meta.url), 'utf8')

const HISTORY = `# History

## How a History Idea Climbs

- What they meet first, then next.

## Rules for History

- What is different here.

## Topic: Hitler, Germany in the 1930s (Weimar)

- Sent only when the course is about it.
`

for (const name of readdirSync(new URL('../guidance/subjects', import.meta.url))) it(`subjects/${name} has nothing wrong with it`, () => {
  assert.deepEqual(readSubject(name.replace(/\.md$/, ''), file(`subjects/${name}`)).problems, [])
})

it('opens a subject with one file', () => {
  const { subject: whole, problems } = readSubject('history', HISTORY)
  assert.deepEqual(problems, [])
  const subject = { ...whole, only: [{ said: 'the First World War', words: ['the First World War'] }, { said: 'the Second World War', words: ['the Second World War', 'Hitler', 'D-Day'] }] }
  assert.equal(closedPlan({ subject: 'history', topic: 'How Hitler came to power' }, SUBJECTS)?.error.includes('does not make'), true)
  const open = [...SUBJECTS, subject]
  assert.equal(closedPlan({ subject: 'History', topic: 'How Hitler came to power' }, open), null)
  assert.match(closedPlan({ subject: 'history', topic: 'The Vikings' }, open)!.error, /only the First World War or the Second World War/)
  assert.deepEqual(topicsFor(subject, 'The Weimar years').map(({ heading }) => heading), ['Hitler, Germany in the 1930s'])
  assert.deepEqual(topicsFor(subject, 'D-Day'), [])
  // The one list does not name it, so it gets the lesson types that serve every subject.
  const types = Object.keys(typesFor('history'))
  assert.ok(types.includes('passage') && types.includes('choose-one') && !types.includes('write-code'), types.join())
})

it('says in plain words what is wrong with a subject file', () => {
  const wrong = (key: string, text: string, offers = ALL_OFFERED) => readSubject(key, text, offers).problems.join('\n')
  const cases: [string, string, RegExp][] = [
    ['history', HISTORY.replace('# History\n', ''), /^history\.md has no title\. Start the file with "# " and the name of the subject\./],
    ['histroy', HISTORY, /^History is not a subject of Syntax yet\. Add "histroy" to lesson-types\/subjects\.ts first\.$/],
    ['history', HISTORY.replace('# History', '# The Past'), /^The Past has the title "The Past", and Syntax calls it "History"\. Give both the same name\.$/],
    ['Film History', HISTORY.replace('# History', '# Film History'), /Name the file with small letters and hyphens, like "film-history\.md"/],
    ['history', HISTORY.replace('# History\n', '# History\n\nOnly: the First World War\n'), /^History has a line above its first heading: "Only: the First World War"/],
    ['history', HISTORY.replace(/## Rules[\s\S]*(?=## Topic)/, ''), /^History needs two parts/],
    ['history', HISTORY.replace('- What is different here.', ''), /^History has nothing under "## Rules for History"\./],
    ['history', HISTORY.replace('## Rules for History', '## How a History Idea Climbs'), /twice\.$/],
    ['history', HISTORY.replace('## Topic: Hitler, Germany in the 1930s (Weimar)', '## Topic'), /Write "## Topic: " and what it is about\.$/],
    ['history', HISTORY.replace('What is different here.', 'Dates — they matter.'), /^History has a long dash/],
    ['history', HISTORY.replace('What is different here.', 'long '.repeat(1500)), /^History is \d+ characters long\. At most 7000/],
  ]
  for (const [key, text, says] of cases) assert.match(wrong(key, text), says)
  assert.match(wrong('history', HISTORY.replace('What is different here.', 'Use match-pairs for dates.')), /speaks of "match-pairs", a lesson type that is not offered\./)
})

it('hands out every part of the general rules, and notes for every level', () => {
  const sent = [CORE, COURSE_CLIMBS, COURSE_OPENS, HOW_TO_WRITE, SECOND_LOOK, BEFORE_YOU_SEND].join('\n')
  for (const [heading] of file('general.md').matchAll(/^## .+$/gm)) assert.ok(sent.includes(heading), heading)
  assert.deepEqual(Object.keys(LEVEL_NOTES).sort(), [...LEVELS].sort())
})

it('shows whole lessons made of pages of the lesson types its subject has', () => {
  for (const { key, name, rules } of SUBJECTS) for (const { heading, text } of rules) {
    const pages = text.split('\n').filter(line => line.startsWith('{"kind"')).map(line => JSON.parse(line) as { kind: string })
    for (const { kind } of pages) assert.ok(Object.hasOwn(typesFor(key), kind), `${name}, "${heading}": "${kind}" is not a lesson type of ${name}`)
    if (heading === 'The Introduction') assert.ok(pages.length === 1 && pages[0]!.kind === 'introduction', `${name}: "The Introduction" is one introduction page`)
    else if (pages.length) assert.ok(pages[0]!.kind === 'text' && pages[1]?.kind !== 'text', `${name}, "${heading}": a lesson shows the thing done first, and the next page is theirs`)
  }
})

it('has a file for each app, short, and speaking to that app alone', () => {
  assert.deepEqual(Object.keys(PROVIDERS).sort(), [...APP_NAMES].sort())
  for (const [app, bullets] of Object.entries(PROVIDERS)) assert.ok(bullets.length <= 1300, `providers/${app}.md is ${bullets.length} characters long. At most 1300.`)
})

it('is whole in the first 512 characters of the instructions, which is all ChatGPT is sure to read', () => {
  const first = INSTRUCTIONS.slice(0, 512)
  for (const word of [SUBJECTS_SAID, 'plan_course', 'edit_course', 'give the person the link']) assert.ok(first.includes(word), word)
  assert.match(INSTRUCTIONS, /begin your reply with @Syntax/)
  assert.match(INSTRUCTIONS, /ask for the task sheet.*never does it for them/)
  assert.match(ASKING, /only if the answer changes the first lesson[\s\S]*just start/)
})

it('describes every tool, names only tools there are, and never shouts', () => {
  for (const name of Object.keys(ACTIONS) as (keyof typeof ACTIONS)[]) assert.ok(DOES[name], `tools.md has nothing under "## ${name}".`)
  const names = new Set<string>(Object.keys(ACTIONS))
  const said = [INSTRUCTIONS, ASKING, PUBLISHING, ...Object.keys(ACTIONS).map(name => DOES[name as keyof typeof ACTIONS]), CORE, HOW_TO_WRITE, ...Object.values(PROVIDERS), ...SUBJECTS.flatMap(({ order, rules, topics }) => [order, ...rules, ...topics.map(({ part }) => part)].map(({ text }) => text))]
  for (const text of said) {
    for (const [name] of text.matchAll(/\b(?:list|read|check|plan|write|create|edit|undo|publish)_[a-z_]+\b/g)) assert.ok(names.has(name), `${name}: ${text.slice(0, 60)}`)
    assert.doesNotMatch(text, /\b(?:MUST|ALWAYS|NEVER|CRITICAL|IMPORTANT)\b|\u2014/, text.slice(0, 60))
  }
})

it('finds a subject by its file', () => {
  assert.equal(subjectOf('maths')?.name, 'Maths')
  assert.equal(subjectOf('guitar'), undefined)
})
