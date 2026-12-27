// The guide tool's answer: one skill, or several, and the names of the rest.
import { codeOf } from '@syntax-platform/course/actions'
import type { Answered } from './connection.ts'
import { GUIDE_NOTES, GUIDE_TOPICS, type Skill } from './directions.ts'

/** `first`: the skills a course server adds. They come before the course ones, and the first of them is where the AI starts. */
export function guide(topic: unknown, first: readonly Skill[] = []): Answered {
  const all = [...first.map(({ name, description, body }) => ({ topic: name, title: description, text: body })), ...GUIDE_TOPICS]
  const notes = first.length ? [] : GUIDE_NOTES
  const topics = all.map(({ topic, title }) => ({ topic, title }))
  const asked = topic === undefined ? [all[0]!.topic] : [...new Set(String(topic).split(',').map(part => part.trim()).filter(Boolean))]
  const found = asked.map(name => all.find(entry => entry.topic === name) ?? notes.find(entry => entry.topic === name))
  if (!found.length || found.includes(undefined)) {
    return { ok: false, status: 404, code: codeOf(404), error: `No guide topic "${String(topic)}". The topics are: ${[...topics, ...notes].map(t => t.topic).join(', ')}.` }
  }
  return { ok: true, answer: { topics, text: found.map(entry => entry!.text).join('\n\n') } }
}
