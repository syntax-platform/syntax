// Courses for the dev route only. Every kind the player can draw, plus the awkward cases the
// flow has to keep calm: a long name, an empty lesson, one page, and a page with no drawing.
import { motionPage, newCourse, type CourseDoc, type PageDoc } from '@syntax-platform/course'
import { WORKED_EXAMPLES } from '@syntax-platform/course/parts'
import { siteCourseKinds } from '../../course/kinds'
import type { Draft } from '../contract'

/** 80 characters, the longest name the course core allows. */
export const LONG_NAME = 'Slope of a line, from the first small step to the last steep hill and back again'

const choose = (id: string, prompt: string): PageDoc => ({
  id,
  kind: 'choose-one',
  input: {
    prompt,
    choices: [
      { id: 'half', label: '1/2' },
      { id: 'two', label: '2' },
    ],
    answer: 'half',
    why: 'Slope is rise over run, so 2 over 4 is 1/2.',
  },
})

export function everyKindCourse(): CourseDoc {
  return {
    ...newCourse('every-kind', LONG_NAME),
    description: 'A short course that tries every kind of page.',
    lessons: [
      {
        id: 'start',
        name: 'A Single Step',
        pages: [{ id: 'hello', kind: 'text', input: { title: 'Start here', body: 'Slope tells you how steep a line is.' } }],
      },
      {
        id: 'kinds',
        name: 'Every Kind',
        pages: [
          { id: 'read', kind: 'text', input: { body: 'Rise is how far up. Run is how far across.' } },
          choose('pick', 'A line rises 2 for every 4 it runs. What is its slope?'),
          { id: 'soon', kind: 'sketch', input: { note: 'Still to draw' } },
          motionPage('curve', 'cm-4'),
          { id: 'keys', kind: 'keypad', input: WORKED_EXAMPLES.keypad },
          { id: 'tiles', kind: 'build-from-tiles', input: WORKED_EXAMPLES['build-from-tiles'] },
          { id: 'code', kind: 'read-code', input: siteCourseKinds.get('read-code')!.example },
          { id: 'write', kind: 'write-code', input: siteCourseKinds.get('write-code')!.example },
        ],
      },
      {
        id: 'later',
        name: 'What Comes Next',
        pages: [],
      },
    ],
  }
}

export function onePageCourse(): CourseDoc {
  return {
    ...newCourse('one-page', 'One Question'),
    lessons: [
      {
        id: 'only',
        name: 'The Only Lesson',
        pages: [choose('only-page', 'A line rises 2 for every 4 it runs. What is its slope?')],
      },
    ],
  }
}

export function eightyPageCourse(): CourseDoc {
  const lessons = Array.from({ length: 8 }, (_, lessonIndex) => {
    const number = lessonIndex + 1
    const pages: PageDoc[] = Array.from({ length: 10 }, (_, pageIndex) => {
      const n = pageIndex + 1
      const id = `part-${number}-page-${n}`
      if (n % 2 === 0) return choose(id, `Part ${number}, page ${n}. A line rises 2 for every 4 it runs. What is its slope?`)
      return {
        id,
        kind: 'text',
        input: { body: `Part ${number}, page ${n}. Slope is how far a line rises for each step it runs.` },
      }
    })
    return { id: `part-${number}`, name: `Part ${number}`, pages }
  })
  return { ...newCourse('eighty-pages', 'Eighty Pages of Slope'), lessons }
}

export type SampleId = 'every' | 'eighty' | 'one'

export function sampleCourse(which: SampleId): CourseDoc {
  if (which === 'eighty') return eightyPageCourse()
  if (which === 'one') return onePageCourse()
  return everyKindCourse()
}

export function sampleDraft(which: SampleId): Draft {
  const course = sampleCourse(which)
  return {
    id: `sample-${which}`,
    ask: { words: 'slope of a line', who: 'me', length: 'half-hour' },
    ai: 'chatgpt',
    course,
    marks: {},
    past: [],
    createdAt: 1,
    changedAt: 1,
  }
}
