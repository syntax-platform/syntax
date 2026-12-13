// The made-up schools, classes, courses and people of sample-data.json (made by plan/library-v2/sample-data.mjs), checked and typed.
// Only the Dev demo and the tests use them: a build without the demo never loads the file, so no school exists
// there (data-today-and-needed.md, 3.8).
import { z } from 'zod'
import { ClassDoc, CourseCard, School, Shelf, emptyShelf } from './model'

export interface SampleProgress {
  finished: number
  lessons: number
  openedAt?: number
  finishedAt?: number
}

export interface SamplePerson {
  who: string
  shelf: Shelf
  /** Courses the person added themselves, by course id. */
  own: { id: string; addedAt: number }[]
  progress: Map<string, SampleProgress>
}

export interface Sample {
  today: string
  schools: Map<string, School>
  classes: Map<string, ClassDoc>
  /** Every course card, by reference. `placeholder` cards have no lessons on this site. */
  cards: Map<string, CourseCard & { placeholder: boolean }>
  people: Map<string, SamplePerson>
}

const Person = z.object({
  who: z.string(),
  schools: Shelf.shape.schools,
  classes: z.array(z.object({ id: z.string(), school: z.string().nullable(), addedAt: z.number() })),
  courses: z.array(z.string()),
  pins: z.array(z.object({ id: z.string(), at: z.number() })),
  done: Shelf.shape.marks,
  own: z.array(z.object({ id: z.string(), class: z.string(), title: z.string(), due: z.string().optional() })),
  progress: z.record(z.string(), z.object({
    finished: z.number(),
    of: z.number(),
    openedAt: z.number().optional(),
    finishedAt: z.number().optional(),
  })),
})

const File = z.object({
  today: z.string(),
  schools: z.array(School),
  classes: z.array(ClassDoc),
  courses: z.array(CourseCard.extend({ placeholder: z.boolean() })),
  people: z.record(z.string(), Person),
})

/** The course id a sample reference stands for: `syntax:<id>` or `course:<id>@<n>`. */
export function sampleCourseId(ref: string): string {
  return ref.startsWith('syntax:') ? ref.slice('syntax:'.length) : ref.slice('course:'.length).split('@')[0]!
}

/** Reads the sample file. Throws when it does not match the shapes, which a test catches. */
export function readSample(raw: unknown): Sample {
  const file = File.parse(raw)
  const people = new Map<string, SamplePerson>()
  for (const [name, person] of Object.entries(file.people)) {
    const shelf = Shelf.parse({
      ...emptyShelf(),
      schools: person.schools,
      classes: person.classes.map(entry => ({ ...entry, release: 1 })),
      pins: person.pins,
      marks: person.done,
      own: person.own.map(item => ({ ...item, at: 0 })),
    })
    // Added in the order listed, a minute apart, a day before the sample's today.
    const added = Date.parse(`${file.today}T09:00:00Z`) - 86_400_000
    people.set(name, {
      who: person.who,
      shelf,
      own: person.courses.map((ref, index) => ({ id: sampleCourseId(ref), addedAt: added + index * 60_000 })),
      progress: new Map(Object.entries(person.progress).map(([id, seen]) => [id, {
        finished: seen.finished,
        lessons: seen.of,
        ...(seen.openedAt !== undefined ? { openedAt: seen.openedAt } : {}),
        ...(seen.finishedAt !== undefined ? { finishedAt: seen.finishedAt } : {}),
      }])),
    })
  }
  return {
    today: file.today,
    schools: new Map(file.schools.map(school => [school.id, school])),
    classes: new Map(file.classes.map(doc => [doc.id, doc])),
    cards: new Map(file.courses.map(card => [card.ref, card])),
    people,
  }
}

/** Loads the sample file only when the demo asks for it, so it is never part of the site's first download. */
export async function loadSample(): Promise<Sample> {
  const file = await import('./sample-data.json')
  return readSample(file.default)
}
