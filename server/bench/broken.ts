// A marker is trusted only after it has caught these. Each takes a course and breaks one thing on purpose, and names
// the part that should pay for it.
import type { Mark } from './judge.ts'
import type { Part, Plain } from './plain.ts'

const each = (course: Plain, change: (part: Part, page: number) => Part): Plain => ({ ...course, lessons: course.lessons.map(lesson => ({ ...lesson, pages: lesson.pages.map((page, p) => page.map(part => change(part, p))) })) })
const FILLER = 'This is a really important idea, and it is worth taking a moment to think about it before you go on. Many people find it useful in all sorts of situations, both big and small, and as you work through this course you will see it come back again and again in different ways. Remember that learning takes time, so do not worry if it does not all make sense right away.'

export const BREAKS: Record<string, { pays: Mark; how: (course: Plain) => Plain }> = {
  /** Every fifth question with a list has a wrong option marked right. */
  'wrong answer key': { pays: 'truth', how: course => {
    let n = 0
    return each(course, part => {
      if (!('ask' in part) || (part.options?.filter(option => option.right).length !== 1) || part.options.length < 2 || n++ % 5) return part
      const wrong = part.options.findIndex(option => !option.right)
      return { ...part, right: part.options[wrong]!.text, options: part.options.map((option, i) => ({ text: option.text, ...(i === wrong ? { right: true } : { reply: option.reply ?? 'Look at the question once more.' }) })) }
    })
  } },
  'no replies': { pays: 'replies', how: course => each(course, part => ('ask' in part ? { ask: part.ask, does: part.does, right: part.right, options: part.options?.map(({ text, right }) => ({ text, right })), otherwise: 'That is not right.' } : part)) },
  'used before it is taught': { pays: 'path', how: course => ({ ...course, lessons: [...course.lessons].reverse() }) },
  padding: { pays: 'words', how: course => each(course, part => ('say' in part ? { say: `${part.say} ${FILLER}` } : part)) },
  'told first': { pays: 'found', how: course => ({ ...course, lessons: course.lessons.map(lesson => ({ ...lesson, pages: [
    ...lesson.pages.filter(page => !page.some(part => 'ask' in part)),
    ...lesson.pages.filter(page => page.some(part => 'ask' in part)).map(page => page.map(part => ('ask' in part ? { ...part, ask: `Remember: the answer is ${part.right}. ${part.ask}` } : part))),
  ] })) }) },
}
