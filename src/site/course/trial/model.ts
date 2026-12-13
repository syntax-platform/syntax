// Trial. What all three structures share: the stops, the one that is picked, and the one button.
import { useState } from 'react'
import type { SiteCourse } from '../../courses'
import { SETTINGS } from './settings'
import { readCourse, type CourseReading } from '../courseReading'

const BASE = `${import.meta.env.BASE_URL}trial-art/`

export interface Stop {
  id: string
  name: string
  kind: 'lesson' | 'card'
  standing: 'finished' | 'current' | 'locked' | 'new'
  pages: number
  done: number
  art: string
}

export interface Trial {
  course: SiteCourse
  stops: Stop[]
  picked: number
  pick: (index: number) => void
  action: { word: string; quiet: boolean; press: () => void }
  finished: number
}

export function useTrial(course: SiteCourse, reading: CourseReading, open: (id: string) => void, openCard: () => void): Trial {
  const lessons: Stop[] = reading.lessons.map(lesson => {
    const standing = lesson.standing === 'opened' ? 'new' : lesson.standing
    // The sample has no saved place, so the trial says page 3 for the lesson you are on.
    const done = lesson.standing === 'finished' ? lesson.pages : lesson.standing === 'current' && reading.finished > 0 ? Math.max(2, lesson.pagesDone) : 0
    return { id: lesson.id, name: lesson.name, kind: 'lesson', standing, pages: lesson.pages, done, art: `${BASE}${lesson.id}.webp` }
  })
  // For looking only: eight lessons, by showing the course's own four again, still locked.
  if (SETTINGS.get('count') === '8') {
    lessons.push(...lessons.map(stop => ({ ...stop, id: `${stop.id}-again`, standing: 'locked' as const, done: 0 })))
  }
  const all = reading.finished === lessons.length
  const stops: Stop[] = [...lessons, {
    id: 'card', name: 'Your Course Card', kind: 'card', standing: all ? 'finished' : 'locked', pages: 0, done: 0, art: `${BASE}course-${course.id}.webp`,
  }]
  const current = Math.max(0, all ? stops.length - 1 : stops.findIndex(stop => stop.standing === 'current'))
  const [picked, setPicked] = useState(current)
  const stop = stops[picked]
  const pick = (index: number) => setPicked(Math.min(stops.length - 1, Math.max(0, index)))
  const action = stop.standing === 'locked'
    ? { word: `Go to Lesson ${current + 1}`, quiet: true, press: () => pick(current) }
    : stop.kind === 'card'
      ? { word: 'Open', quiet: false, press: openCard }
      : { word: stop.standing === 'finished' ? 'Review' : stop.done > 0 ? 'Continue' : 'Start', quiet: false, press: () => open(stop.id) }
  return { course, stops, picked, pick, action, finished: reading.finished }
}

export const courseArt = (id: string) => `${BASE}course-${id}.webp`

/** What the course page opens on: the lesson you are on, or the card once every lesson is done. */
export function stageArt(course: SiteCourse): { src: string; lesson: boolean } {
  const reading = readCourse(course, { owned: true })
  const all = reading.lessons.length > 0 && reading.finished === reading.lessons.length
  const current = reading.lessons.find(lesson => lesson.standing === 'current') ?? reading.lessons[0]
  return all || !current ? { src: courseArt(course.id), lesson: false } : { src: `${BASE}${current.id}.webp`, lesson: true }
}
