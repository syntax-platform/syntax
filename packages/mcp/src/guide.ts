// The guide tool's answer: one skill, or several, and the names of the rest.
import { codeOf } from '@syntax-platform/course/actions'
import { GUIDE_NOTES, GUIDE_TOPICS, type Skill } from './directions.ts'

/** What the guide says when it is asked for nothing in particular. */
const STARTS_WITH = [
  '# Syntax courses\n\nTo start or continue, call plan_course. It gives the next step. For writing advice use structuring-a-lesson. Ask for a specific topic such as java or systems when needed.',
  /^## Changing a course\n[\s\S]*?(?=\n## |$(?![\s\S]))/m.exec(GUIDE_TOPICS[0]!.text)![0].trim(),
].join('\n\n')

/** `first`: the skills a course server adds. They come before the course ones, and the first of them is where the AI starts. */
export function guide(topic: unknown, first: readonly Skill[] = []) {
  const all = [...first.map(({ name, description, body }) => ({ topic: name, title: description, text: body })), ...GUIDE_TOPICS]
  const notes = GUIDE_NOTES
  const topics = all.map(({ topic, title }) => ({ topic, title }))
  if (topic === undefined && !first.length) return { ok: true as const, answer: { topics, text: STARTS_WITH } }
  const asked = topic === undefined ? [all[0]!.topic] : [...new Set(String(topic).split(',').map(part => part.trim()).filter(Boolean))]
  const found = asked.map(name => all.find(entry => entry.topic === name) ?? notes.find(entry => entry.topic === name))
  if (!found.length || found.includes(undefined)) {
    return { ok: false as const, status: 404 as const, code: codeOf(404), error: `No guide topic "${String(topic)}". The topics are: ${[...topics, ...notes].map(t => t.topic).join(', ')}.` }
  }
  return { ok: true as const, answer: { topics: topic === undefined ? topics : [], text: found.map(entry => entry!.text).join('\n\n') } }
}

/** Browser tools already supply the next step. Keep the full file index for standalone clients. */
export function browserGuide(topic: unknown) {
  const result = guide(topic)
  if (!result.ok) return { ...result, error: 'Unknown topic. Use the topic from plan_course or the name of a lesson type.' }
  return { ok: true as const, answer: { topics: [], text: result.answer.text } }
}
