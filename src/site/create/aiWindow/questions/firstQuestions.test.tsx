import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FirstQuestions, type Answer } from './FirstQuestions'
import { questionsIn } from './questionsIn'

beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }))
afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals() })

const show = (more: Partial<Parameters<typeof FirstQuestions>[0]> = {}, takes = true) => {
  const send = vi.fn(async (_: Answer) => takes)
  render(<FirstQuestions questions={{ topic: 'Loops', asks: ['experience', 'length'] }} send={send} {...more} />)
  return send
}
const slider = () => screen.getByRole('slider', { name: 'How long should it be?' })
const says = () => slider().getAttribute('aria-valuetext')
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('the first questions in the chat', () => {
  it('starts with nothing chosen, at Medium', async () => {
    const send = show()
    press('Start')
    await waitFor(() => expect(send).toHaveBeenCalledWith(expect.objectContaining({ experience: undefined, length: 'medium' })))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Start' })).toBeNull())
  })

  it('sends what was chosen by keyboard, in words a person would write', async () => {
    const send = show()
    press('A Little')
    fireEvent.keyDown(slider(), { key: 'ArrowRight' })
    expect(says()).toBe('Long, 30 minutes')
    press('Start')
    await waitFor(() => expect(send).toHaveBeenCalledWith({ experience: 'some', length: 'long', said: expect.stringMatching(/Loops a little.*Long/) }))
  })

  it.each([['End', 'extreme', 'Extreme (not recommended), 60 minutes'], ['PageUp', 'very-long', 'XL, 45 minutes']])('asks once more before a very long course, %s', async (key, length, said) => {
    const send = show()
    fireEvent.keyDown(slider(), { key: 'ArrowRight' })
    fireEvent.keyDown(slider(), { key })
    expect(says()).toBe(said)
    press('Start')
    expect(screen.getByRole('alertdialog', { name: 'Are you sure?' }).textContent).toMatch(/will not finish on non-paid accounts\. Use at your own discretion\./)
    press('Go Back')
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(says(), 'what they chose stays').toBe(said)
    await waitFor(() => expect(document.activeElement).toBe(slider()))
    press('Start')
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
    expect(screen.queryByRole('alertdialog')).toBeNull()
    press('Start')
    expect(send).not.toHaveBeenCalled()
    press("I'm Sure")
    await waitFor(() => expect(send).toHaveBeenCalledWith(expect.objectContaining({ length })))
  })

  it('does not ask again once they said so, and only if they went on', async () => {
    const end = () => fireEvent.keyDown(slider(), { key: 'End' })
    show()
    end(); press('Start')
    fireEvent.click(screen.getByRole('checkbox', { name: "Don't Show Again" }))
    press('Go Back'); press('Start')
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    press("I'm Sure")
    cleanup()
    const send = show()
    end(); press('Start')
    await waitFor(() => expect(send).toHaveBeenCalledWith(expect.objectContaining({ length: 'extreme' })))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('gives the words to write when the chat does not take the answer', async () => {
    show({}, false)
    press('Well')
    press('Start')
    expect((await screen.findByRole('status')).textContent).toMatch(/^Write this in the chat: I know Loops well\./)
  })

  it('asks only what is not known yet', () => {
    show({ questions: { topic: 'Loops', asks: ['length'], experience: 'new' } })
    expect(screen.queryByText('How well do you know Loops?')).toBeNull()
    cleanup()
    show({ questions: { topic: 'Loops', asks: ['experience'], length: 'extreme' } })
    expect(screen.queryByRole('slider')).toBeNull()
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy()
  })

  it('stays as it was answered when the chat is opened again', () => {
    show({ answered: { experience: 'well', length: 'short' } })
    expect(screen.getByRole('button', { name: 'Well' }).getAttribute('aria-pressed')).toBe('true')
    expect(says()).toBe('Short, 5 minutes')
    fireEvent.keyDown(slider(), { key: 'ArrowRight' })
    expect(says()).toBe('Short, 5 minutes')
  })
})

describe('what to ask', () => {
  it('comes from the answer, or from the call in a chat that hides the answer\'s data', () => {
    const questions = { topic: 'Loops', asks: ['length'] }
    expect(questionsIn({ _meta: { syntaxQuestions: questions } }, {})).toEqual(questions)
    expect(questionsIn({}, { topic: 'Loops' })).toEqual({ topic: 'Loops', asks: ['experience', 'length'] })
    expect(questionsIn({}, { topic: 'Loops', length: 'long' })).toEqual({ topic: 'Loops', asks: ['experience'], length: 'long' })
  })

  it('is nothing after an error, or when all is known', () => {
    expect(questionsIn({ isError: true }, { topic: 'Loops' })).toBeNull()
    expect(questionsIn({}, { topic: 'Loops', experience: 'new', length: 'long' })).toBeNull()
  })
})
