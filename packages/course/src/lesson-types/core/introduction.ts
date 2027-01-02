// The page a course opens with. It sets what to expect and asks nothing: one real thing they know, what the subject is, and
// what this course does with it. It is written to be heard: the robot reads this page out, word for word, so it has no
// "say" of its own, and nothing on it that only an eye can follow.
import { z } from 'zod'
import type { CourseDoc, PageDoc } from '../../doc.js'
import type { LessonType } from '../../lesson-types.js'

/** A list, a heading, a program or a sum on lines of its own cannot be listened to. They belong in the picture. A short
 *  $(-3, 4)$ in a sentence is read out well. */
const FOR_THE_EYE = /\$\$|```|^\s*\$[^$]*\$\s*$|^\s*(?:[-*•]|\d+[.)]|#{1,4})\s/m
const spoken = (what: string) => z.string().trim().min(1).max(420, 'Keep each part to two or three sentences.')
  .refine(text => !FOR_THE_EYE.test(text), 'This page is read aloud: write sentences, with no list, heading, program or line of maths by itself. Those go in the picture, in "before".')
  .describe(what)

export const introductionInput = z.strictObject({
  title: z.string().trim().min(1).max(60).describe('The question the page answers: "What Is Trigonometry?"'),
  case: spoken('One real thing from their life where the subject is at work, with its numbers or names. At most 40 words.'),
  what: spoken('What the subject is, said from that case, and what people use it for.'),
  course: spoken('What they will be able to do at the end, and how the course gets them there.'),
})
export type IntroductionInput = z.infer<typeof introductionInput>

/** The page in the order it is read, a paragraph for each part. */
export const introductionText = ({ case: real, what, course }: IntroductionInput): string => [real, what, course].join('\n\n')

/** How many words it is: 20 to 40 seconds of listening. */
export const INTRODUCTION_WORDS = { least: 50, most: 100 } as const

export const introductionType: LessonType<IntroductionInput> = {
  kind: 'introduction',
  name: 'Introduction',
  does: null,
  purpose: 'The first page of a course. It says what the subject is and what they will be able to do, and the robot reads it out.',
  task: 'Read this',
  input: introductionInput,
  example: {
    title: 'What Is Trigonometry?',
    case: 'You want to know how tall a tree is, and you cannot climb it. But you can stand 20 metres away and measure how steeply you look up to see its top.',
    what: 'Those two numbers are enough. **Trigonometry** finds the sides and angles of a triangle from the few you can measure. People use it to build roofs, fly planes and make games.',
    course: 'On a test, you get a triangle with one side missing. By the end you can find that side, and say how you know. We start with two triangles of the same shape, and you see every step before you try it.',
  },
  advice: [
    'Read it out loud before you send it. Where you run out of breath, or would say it another way to a friend, change it.',
    'Show the case in "before": the graph, the picture, or the finished program running.',
    'Send no "say": the robot reads this page itself.',
  ],
}

/** Introductions that stand where they introduce nothing, or that would be talked over. */
export function introductionFaults(course: Pick<CourseDoc, 'lessons'>): { lesson: number; page: number; code: 'introduction-place' | 'introduction-say' | 'introduction-picture'; message: string }[] {
  return course.lessons.flatMap((lesson, li) => lesson.pages.flatMap((page: PageDoc, pi) => {
    if (page.kind !== 'introduction') return []
    return [
      ...(li || pi ? [{ lesson: li, page: pi, code: 'introduction-place' as const, message: 'An introduction opens the course, and this one comes later.' }] : []),
      ...(page.say || page.help || page.point ? [{ lesson: li, page: pi, code: 'introduction-say' as const, message: 'The robot reads an introduction word for word, and this page gives it something else to say.' }] : []),
      ...(page.before?.some(part => !('text' in part)) ? [] : [{ lesson: li, page: pi, code: 'introduction-picture' as const, message: 'This introduction has nothing to look at while it is read.' }]),
    ]
  }))
}
