// One strong reader marks a course the way its learner would feel it. It is never told who made the course.
import type { CourseDoc } from '@syntax-platform/course'
import { ask } from './ai.ts'
import { asText } from './measure.ts'

export const MARKS = {
  path: 'The lessons go in an order a beginner can follow, each builds on the ones before, each is about one thing, and nothing important for the request is missing or rushed.',
  explained: 'Every new word and idea is explained in plain words before or where it is first used. Nothing is asked before it was taught or can be worked out.',
  light: 'Each page says one thing in few, everyday words. No page is a wall of text, no lesson drags on.',
  doing: 'The learner does the real thing (reads and changes code, solves, says, decides) instead of recalling definitions. The exercises suit the idea, and differ from lesson to lesson for a reason.',
  replies: 'A wrong answer gets a reply about that very mistake, and a right one says why it is right.',
  true: 'Everything is correct, questions have one defensible answer, and nothing needed for an answer is missing from its page.',
  wanted: 'A learner would want to go on: a warm first lesson, real examples, no filler, no talk about the course itself.',
} as const
export type Mark = keyof typeof MARKS
export interface Judged { marks: Record<Mark, number>; score: number; worst: string[] }

export async function judge(course: CourseDoc, asked: string, learner: string, said = ''): Promise<Judged> {
  const prompt = `You judge interactive courses. The learner is ${learner}, and asked: "${asked}"
Each page is shown alone on a phone. "text" pages are read; the others are answered, and hints show after a wrong choice.
Judge what is there against the best human-made beginner course you know. Be strict and use the whole scale: 10 is as good as the best, 7 good with clear faults, 5 mediocre, 3 poor, 1 useless.

${Object.entries(MARKS).map(([name, means]) => `- ${name}: ${means}`).join('\n')}

${said ? `When it was finished, the learner was told: "${said.slice(0, 900)}"\nIf this says it is the first part, judge the part: whether it is the right part, whole and well made.\n\n` : ''}Answer with JSON only: {"marks": {${Object.keys(MARKS).map(name => `"${name}": n`).join(', ')}}, "worst": ["the five worst faults, each naming lesson and page and quoting it, most harmful first"]}

THE COURSE (the first lessons in full)
${asText(course)}`
  const { text } = await ask({ prompt, model: 'opus', effort: 'low' })
  const found = JSON.parse(/\{[\s\S]*\}/.exec(text)![0]) as Omit<Judged, 'score'>
  const marks = Object.values(found.marks)
  return { ...found, score: Math.round((10 * marks.reduce((sum, mark) => sum + mark, 0)) / marks.length) }
}
