// Before a new course is planned, the person says what they know and how long it should be. This stands in front of
// plans.ts: it hands out the questions, and keeps the answers in the key that the AI sends back with its plan.
import { isLevel, type Level } from '@syntax-platform/course'
import { asksTwice, EXPERIENCE, EXPERIENCES, LENGTHS, lessonsInPart, type Experience, type Length, type Question } from '@syntax-platform/course/first-questions'
import { levelOf, type PlanInput } from '@syntax-platform/course/plan'
import { askIfSure, askInWords, IS_SURE, planForLength } from '@syntax-platform/mcp/first-questions'
import { eq } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import { coursePlans } from './db/schema.ts'
import type { Actor } from './events.ts'
import { log } from './log.ts'
import { planCourse } from './plans.ts'

type Sent = Parameters<typeof planCourse>[2]
const PLAIN: readonly Level[] = ['beginner', 'intermediate', 'advanced']

/** "code-beginner-1a2b.long.new": the key of plans.ts, then what the person answered. */
const sealed = (key: string, length: Length, experience: string) => [key, length, experience].join('.')
function opened(sent: string | undefined) {
  const [key, length, experience] = sent?.split('.') ?? []
  return {
    key,
    length: LENGTHS.find(one => one === length),
    experience: experience === 'unsaid' ? 'unsaid' as const : EXPERIENCES.find(one => one === experience),
  }
}

/** Where they start. A school year stays, whatever they know of this topic. */
function startOf(sent: Sent, experience: Experience): Pick<PlanInput, 'learner'> & { level?: Level } {
  const { learner: says, level: words } = EXPERIENCE[experience]
  const learner = !sent.learner ? says : sent.learner.includes(says) ? sent.learner : `${sent.learner.slice(0, 270).replace(/[\s.]*$/, '.')} ${says}`
  const level = isLevel(sent.level) ? sent.level : undefined
  const plain = PLAIN.includes(levelOf({ subject: sent.subject!, level, learner }))
  return { learner, level: plain && (experience === 'new' || !level) ? words : level }
}

export async function planNewCourse(db: Db, actor: Actor, sent: Sent): ReturnType<typeof planCourse> {
  if (sent.courseId) return withPartSize(db, await planCourse(db, actor, { ...sent, key: opened(sent.key).key }))
  const held = opened(sent.key)
  const length = sent.length ?? held.length
  const experience = sent.experience ?? held.experience
  const asks: Question[] = [...(experience ? [] : ['experience' as const]), ...(length ? [] : ['length' as const])]
  // Another answer than the key holds is a course that is taught or sized another way, so how to plan it comes again.
  const key = held.length && (held.length !== length || held.experience !== experience) ? undefined : held.key
  const known = experience && experience !== 'unsaid' && sent.subject ? startOf(sent, experience) : {}
  const unsure = !!length && asksTwice(length) && held.key !== IS_SURE && !asksTwice(held.length)
  const done = await planCourse(db, actor, {
    ...sent, learner: sent.learner ?? 'Not said yet.', ...known, length, key,
    // Their answers are what an open request was missing.
    ...(sent.request === 'open' ? { request: 'ready' as const } : {}),
    ...(key && !unsure ? {} : { lessons: undefined }),
  })
  if (!done.ok || done.courseId) return done
  if (!length || !experience) {
    // Their answers set the level, so the guide sent before them names none.
    const questions = { topic: sent.topic!, asks, ...(experience && experience !== 'unsaid' ? { experience } : {}), ...(length ? { length } : {}) }
    log('info', 'plan.questions', { topic: sent.topic, asks })
    return { ok: true, questions, text: askInWords(questions, done.key ? { key: done.key, text: done.text.replace(/, level "[^"]+"/, '') } : undefined) }
  }
  if (unsure) return { ok: true, text: askIfSure }
  // It still waits for the task sheet.
  if (!done.key) return { ...done, text: `${done.text}\n\nSend length "${length}" and experience "${experience}" again.` }
  const whole = sealed(done.key, length, experience)
  return { ...done, key: whole, text: `${done.text.replaceAll(done.key, whole)}\n\n${planForLength(length)}` }
}

/** An answer that asks for the next part of a course says how many lessons it has. */
export async function withPartSize<T extends { ok: boolean; courseId?: string | null; nextUnit?: string; text?: string }>(db: Db, done: T): Promise<T> {
  if (!done.ok || !done.nextUnit || !done.courseId) return done
  const [row] = await db.select().from(coursePlans).where(eq(coursePlans.courseId, done.courseId))
  return row?.plan.length ? { ...done, text: `${done.text}\n\nThis part has ${lessonsInPart(row.plan.length)}.` } : done
}
