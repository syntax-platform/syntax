import { expect, it } from 'vitest'
import { LessonEngine, stagesOf, type PageDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'

const lessonTypes = courseLessonTypes(), example = lessonTypes.get('problem')!.example as object
const text = (id: string) => ({ id, kind: 'text', input: { body: 'Read.' } }) as PageDoc
const problem = (id: string, stage: string) => ({ id, kind: 'problem', input: { ...example, stage } }) as PageDoc

it('works the stages out from the problems, and has none without them', () => {
  expect(stagesOf([text('a'), text('b')])).toBeNull()
  expect(stagesOf([text('a'), problem('b', 'worked'), text('c'), problem('d', 'guided'), problem('e', 'try')])).toEqual(['see', 'worked', 'worked', 'guided', 'try'])
})

it('says the stage of each page of a lesson, and nothing where a place cannot draw a problem', () => {
  const pages = [text('a'), problem('b', 'try')]
  expect(new LessonEngine(pages, lessonTypes).read().steps.map(step => step.stage)).toEqual(['see', 'try'])
  expect(new LessonEngine(pages, lessonTypes, { drawable: kind => kind !== 'problem' }).read().steps).toEqual([{ id: 'a', state: 'now', outcome: 'none' }])
})
