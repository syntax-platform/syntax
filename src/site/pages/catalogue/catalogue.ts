// What the Catalogue shows: every lesson type under its subject, from the one list, each with a page of its own to open. The
// pages are a course like any other (catalogue.syntax), so they are checked and worked out as any course is.
import { LESSON_TYPES, LEVEL_NAMES, SUBJECTS, TYPE_SUBJECTS, type CourseDoc, type Level, type Line } from '@syntax-platform/course'
import { siteLessonTypes } from '../../course/lessonTypes'
import type { CourseCoverHue } from '../../library/libraryModel'
import { resolveCategory } from '../../ui/planet'
import text from './catalogue.syntax?raw'

export const CATALOGUE = JSON.parse(text) as CourseDoc

export interface Card { kind: string; name: string; tags: string[]; hue: CourseCoverHue }
export interface Shelf { id: string; name: string; cards: Card[] }

const everyone = Object.assign({}, ...Object.values(LESSON_TYPES).map(({ levels }) => levels)) as Line['levels']
/** "High School", "9 to 12"; "Beginner to Advanced"; "Every Level" for a type that everybody meets. A level with grades says them, and levels without any are one tag together. */
export function tagsOf(levels: Line['levels']): string[] {
  const all = Object.entries(levels) as [Level, readonly number[]][]
  const span = (names: readonly (string | number)[]) => (names.length > 1 ? `${names[0]} to ${names.at(-1)}` : `${names[0]}`)
  if (Object.keys(everyone).every(level => level in levels)) return ['Every Level']
  const plain = all.filter(([, grades]) => !grades.length).map(([level]) => LEVEL_NAMES[level])
  return [...all.filter(([, grades]) => grades.length).flatMap(([level, grades]) => [LEVEL_NAMES[level], span(grades)]), ...plain.length ? [span(plain)] : []]
}

const cards = (hue: (line: Line) => CourseCoverHue, here: (line: Line) => boolean): Card[] =>
  Object.entries(LESSON_TYPES).filter(([, line]) => here(line)).map(([kind, line]) => ({ kind, name: siteLessonTypes.get(kind)!.name, tags: tagsOf(line.levels), hue: hue(line) }))
const hueOf = (subject: string) => (): CourseCoverHue => resolveCategory(subject).hue
const ended = (line: Line) => 'ended' in line

export const SHELVES: readonly Shelf[] = [
  ...TYPE_SUBJECTS.map(subject => ({ id: subject, name: SUBJECTS[subject].name, cards: cards(hueOf(subject), line => line.subject === subject && !ended(line)) })),
  { id: 'core', name: 'Every Subject', cards: cards(() => 'rose', line => line.subject === 'core' && !ended(line)) },
  { id: 'ended', name: 'Going Away', cards: cards(() => 'neutral', ended) },
]
