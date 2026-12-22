import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { siteCourseKinds } from '../../site/course/kinds'
import { authored, coursePages, exhibits, fieldsOf, tidyJson } from '../exhibits'
import { Showcase } from '../Showcase'
import { STUDIES } from '../studies'
import { beam, drift, flight, GRAVITY, insertionSteps, launched, LAUNCH, prism, quickSteps } from '../studies/rules'

describe('the wall', () => {
  it('shows every kind a lesson can play, and every study', async () => {
    render(<Showcase />)
    for (const kind of siteCourseKinds.names()) expect(screen.getByTestId(`showcase-${kind}`)).toBeTruthy()
    for (const study of STUDIES) expect(screen.getByTestId(`showcase-${study.id}`)).toBeTruthy()
    await act(async () => { await import('../../site/courses/realCourses') })
  })

  it('hangs a newly registered kind by itself, under a readable name', () => {
    const newer = { ...siteCourseKinds.get('choose-one')!, kind: 'code-writer' }
    const shown = exhibits([newer, ...siteCourseKinds.list()], () => true)
    expect(shown.at(-1)).toMatchObject({ id: 'code-writer', name: 'Code Writer' })
  })

  it('plays a page with the lesson rules', () => {
    render(<Showcase />)
    const piece = within(screen.getByTestId('showcase-choose-one'))
    fireEvent.click(piece.getByRole('radio', { name: '1/2' }))
    fireEvent.click(piece.getByRole('button', { name: 'Check' }))
    expect(piece.getByTestId('lesson-note').textContent).toContain('Yes, 1/2')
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

describe('the studies', () => {
  const fly = (x: number, y: number) => {
    let probe = launched({ x: LAUNCH.x + x, y: LAUNCH.y + y })
    for (let i = 0; i < 800 && flight(probe) === 'flying'; i += 1) probe = drift(probe, GRAVITY.standard, 0.008)
    return flight(probe)
  }
  it('has an orbit that can be won, and not by aiming at the star', () => {
    expect(fly(90, 0)).toBe('hit')
    expect(fly(90, -45)).toBe('star')
  })
  it('splits white light into seven rays, red bent least', () => {
    const { rays } = beam({ x: 44, y: 340 }, { x: 150, y: 298 }, prism({ x: 296, y: 262 }, 0), 'glass')
    expect(rays).toHaveLength(7)
    expect(rays.every(ray => ray.leaves)).toBe(true)
    expect(rays[0]!.end.y).toBeLessThan(rays[6]!.end.y)
  })
  it('sorts both ways to the same row', () => {
    const row = [5, 3, 8, 1, 9, 2, 7]
    const sorted = [1, 2, 3, 5, 7, 8, 9]
    expect(quickSteps(row).at(-1)!.row).toEqual(sorted)
    expect(insertionSteps(row).at(-1)!.row).toEqual(sorted)
  })
})
