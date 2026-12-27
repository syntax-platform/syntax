import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { siteLessonTypes } from '../../site/course/lessonTypes'
import { setLabEnabled } from '../../site/core/labs'
import { authored, coursePages, exhibits, fieldsOf, figures, tidyJson } from '../exhibits'
import { Showcase } from '../Showcase'

describe('the wall', () => {
  it('shows every kind a lesson can play, and nothing made up', async () => {
    setLabEnabled('planProblems', true)
    render(<Showcase />)
    for (const kind of siteLessonTypes.names()) expect(screen.getByTestId(`showcase-${kind}`)).toBeTruthy()
    expect(document.querySelectorAll('.sx-show-piece')).toHaveLength(siteLessonTypes.names().length + figures().length)
    await act(async () => { await import('../../site/courses/realCourses') })
  })

  it('hangs a newly registered kind by itself, under its name', () => {
    const newer = { ...siteLessonTypes.get('choose-one')!, kind: 'code-writer', name: 'Code Writer' }
    const shown = exhibits([newer, ...siteLessonTypes.list()], () => true)
    expect(shown[0]).toMatchObject({ id: 'code-writer', name: 'Code Writer' })
  })

  it('plays a page with the lesson rules', () => {
    render(<Showcase />)
    const piece = within(screen.getByTestId('showcase-choose-one'))
    fireEvent.click(piece.getByRole('radio', { name: '1/2' }))
    fireEvent.click(piece.getByRole('button', { name: 'Check' }))
    expect(piece.getByTestId('lesson-note').textContent).toContain('Correct')
    fireEvent.click(piece.getByRole('button', { name: 'Start Again' }))
    expect(piece.getByRole('radio', { name: '1/2' }).getAttribute('aria-checked')).toBe('false')
  })

  it('shows how an AI writes a kind, without what Syntax works out itself', () => {
    const keypad = exhibits().find(exhibit => exhibit.id === 'keypad')!
    const text = tidyJson(authored(keypad.pages[0]!))
    expect(text).toContain('"sameAs"')
    expect(text).not.toContain('"worked"')
    expect(JSON.parse(text)).toMatchObject({ kind: 'keypad' })
    const fields = fieldsOf(keypad.declaration!)
    expect(fields.find(field => field.name === 'prompt')).toMatchObject({ needed: true })
    expect(fields.map(field => field.name)).toContain('mistakes.say')
    expect(fields.map(field => field.name)).not.toContain('worked')
  })

  it('takes its extra examples from different courses first', () => {
    const page = (id: string) => ({ id, kind: 'text', input: { body: id } })
    const course = (id: string) => ({ lessons: [{ pages: [page(`${id}1`), page(`${id}2`), page(`${id}3`), page(`${id}4`)] }] }) as never
    expect(coursePages([course('a'), course('b')]).get('text')!.map(item => item.id)).toEqual(['a1', 'b1', 'a2', 'b2', 'a3'])
  })
})
