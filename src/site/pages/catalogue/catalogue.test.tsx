import { readdirSync } from 'node:fs'
import { checkCourse, LESSON_TYPES } from '@syntax-platform/course'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { siteLessonTypes } from '../../course/lessonTypes'
import { findSavedCourse } from '../../courses/saved'
import { CATALOGUE, SHELVES, tagsOf } from './catalogue'
import { CataloguePage } from './CataloguePage'

afterEach(cleanup)
const pictures = readdirSync('src/site/pages/catalogue/pictures')
const kinds = Object.keys(LESSON_TYPES).sort()

it('has every lesson type on one shelf, each with a page that is right and a picture of it', () => {
  expect(SHELVES.flatMap(({ cards }) => cards.map(({ kind }) => kind)).sort()).toEqual(kinds)
  expect(CATALOGUE.lessons.map(({ id }) => id).sort()).toEqual(kinds)
  for (const { id, pages } of CATALOGUE.lessons) expect(pages.map(({ kind }) => kind), id).toEqual([id])
  // Any card opens, whatever was finished before it.
  expect(CATALOGUE.order).toBe('standalone')
  expect(checkCourse(CATALOGUE, siteLessonTypes)).toMatchObject({ ok: true })
  expect(pictures.sort(), 'Take them with scripts/catalogue-pictures.mjs').toEqual(kinds.flatMap(kind => [`${kind}.dark.webp`, `${kind}.light.webp`]))
})

it('says the grades of school, and coding without one', () => {
  expect(tagsOf({ 'high-school': [9, 10, 11, 12] })).toEqual(['High School', '9 to 12'])
  expect(tagsOf({ 'high-school': [10] })).toEqual(['High School', '10'])
  expect(tagsOf({ beginner: [], intermediate: [], advanced: [] })).toEqual(['Beginner to Advanced'])
  expect(tagsOf(LESSON_TYPES.keypad!.levels)).toEqual(['Every Level'])
})

it('opens the type that is pressed', () => {
  const go = vi.fn()
  render(<CataloguePage onNavigate={go} />)
  fireEvent.click(screen.getByTestId('catalogue-keypad'))
  expect(go).toHaveBeenCalledWith('/course/catalogue/lesson/keypad')
  expect(findSavedCourse('catalogue')).toBeTruthy()
})
