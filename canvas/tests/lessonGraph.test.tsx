// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CoursePage } from '../src/pages/CoursePage'
import { LessonMotion } from '../src/course/lesson/LessonMotion'

let root: Root
let container: HTMLDivElement

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  localStorage.clear()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

function graphText(): string {
  return container.querySelector('[data-testid="lesson-graph"]')?.textContent ?? ''
}

async function press(key: string) {
  const slider = container.querySelector('[role="slider"]')
  await act(async () => {
    slider?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })
}

describe('the lesson graph', () => {
  it('draws each Curves lesson as its own graph', async () => {
    await act(async () => root.render(<LessonMotion lessonId="cm-1" />))
    expect(graphText()).toContain('4 along the line')

    await act(async () => root.render(<LessonMotion lessonId="cm-2" />))
    expect(graphText()).toContain('10 in 2, average speed 5')
    await press('ArrowUp')
    expect(graphText()).toContain('12 in 2, average speed 6')

    await act(async () => root.render(<LessonMotion lessonId="cm-3" />))
    expect(graphText()).toContain('Rises 4 for the same step across')

    await act(async () => root.render(<LessonMotion lessonId="cm-5" />))
    expect(graphText()).toContain('Area 8, the distance')

    await act(async () => root.render(<LessonMotion lessonId="cm-8" />))
    expect(graphText()).toContain('One trip, 4 along the path')
  })

  it('a lesson uses the course page: the bar, the name, and the graph', async () => {
    await act(async () => root.render(<CoursePage courseId="curves" lessonId="cm-1" />))
    expect(container.querySelector('[data-testid="page-lesson-remake"]')).toBeTruthy()
    expect(container.querySelector('[data-testid="lesson-page-bar"]')).toBeTruthy()
    expect(container.querySelector('.sx-remake-lesson-name-line')?.textContent).toBe('Distance over time')
    expect(graphText()).toContain('4 along the line')
    expect(container.querySelector('iframe')).toBeNull()
  })

  it('the course is the list of those pages', async () => {
    await act(async () => root.render(<CoursePage courseId="curves" lessonId={null} />))
    const list = container.querySelector('[data-testid="course-lesson-list"]')
    expect(list?.querySelectorAll('a')).toHaveLength(8)
    expect(list?.textContent).toContain('Average speed')
    expect(list?.textContent).toContain('Page 2 of 8')
  })
})
