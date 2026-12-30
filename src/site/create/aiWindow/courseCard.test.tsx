import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { PageDoc } from '@syntax-platform/course'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { draftOfCreate, draftOfEdit, type CardCourse } from './cardState'
import { newWords } from './changes'
import { CourseCard } from './CourseCard'
import { cut, devHost, type Scenario } from './devHost'
import { LessonPlayer } from './LessonPlayer'
import { LessonPlay } from './play'

const ask = (id: string, prompt = `Question ${id}?`) => ({
  id, kind: 'choose-one', input: { prompt, answer: 'yes', choices: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No', hint: 'Not that one.' }], why: 'Because it is so.' },
}) as unknown as PageDoc
const course = { id: 'c', name: 'Bees', lessons: [{ id: 'a', name: 'First', pages: [ask('1'), ask('2')] }, { id: 'b', name: 'Second', pages: [ask('3')] }] }

vi.mock('../../course/pages', async original => {
  const pages = await original<typeof import('../../course/pages')>()
  return { ...pages, renderPage: (page: PageDoc, context: never) => {
    if (page.id === 'breaks' && page.kind !== 'text') throw new Error('a shape nobody foresaw')
    return pages.renderPage(page, context)
  } }
})

describe('the course while it is being written', () => {
  it('never breaks wherever the call is cut, and only ever gains pages', () => {
    const json = JSON.stringify({ asked: 'Teach me bees', course })
    let most = 0
    for (let at = 1; at <= json.length; at += 3) {
      const draft = draftOfCreate(cut(json, at), false)
      const whole = draft?.course.lessons.flatMap(lesson => lesson.pages ?? []).length ?? 0
      expect(whole).toBeGreaterThanOrEqual(most)
      most = whole
    }
    expect(draftOfCreate({ course }, true)?.course.lessons.map(lesson => lesson.pages?.length)).toEqual([2, 1])
  })

  it('shows a change on the page it changes, and a new page where it goes', () => {
    const base: CardCourse = { name: 'Bees', look: { id: 'c' }, lessons: course.lessons.map(lesson => ({ ...lesson, count: lesson.pages.length })) }
    const set = draftOfEdit({ ops: [{ op: 'page.set', args: { lessonId: 'a', pageId: '2', input: ask('2', 'Asked better?').input } }] }, true, base)
    expect([set.lessonId, set.pageAt]).toEqual(['a', 1])
    expect(set.course.lessons[0]!.pages![1]!.input).toMatchObject({ prompt: 'Asked better?' })
    const add = draftOfEdit({ ops: [{ op: 'batch', args: { calls: [{ op: 'page.add', args: { lessonId: 'a', at: 1, page: ask('new') } }] } }] }, true, base)
    expect(add.course.lessons[0]!.pages!.map(page => page.id)).toEqual(['1', 'new', '2'])
    expect(draftOfEdit({ ops: [{ op: 'page.set' }, null, { op: 'page.add', args: { lessonId: 'gone', page: {} } }] }, true, base).course.lessons).toEqual(base.lessons)
  })
})

it('finds the words that are new', () => {
  expect(newWords('a path goes up'.split(' '), 'a steep path goes up fast'.split(' '))).toEqual([1, 5])
  expect(newWords([], ['new'])).toEqual([0])
  expect(newWords(['same'], ['same'])).toEqual([])
})

describe('playing a lesson that can change', () => {
  const answer = (play: LessonPlay, choice: string) => { play.send({ type: 'answer', value: choice }); play.send({ type: 'check' }) }

  it('keeps the work on every page but the one that changed', () => {
    const play = new LessonPlay([ask('1'), ask('2')])
    answer(play, 'yes')
    expect(play.read().steps[0]!.outcome).toBe('first')
    play.setPages([ask('1'), ask('2', 'Asked better?')])
    expect(play.read().steps[0]!.outcome).toBe('first')
    play.setPages([ask('1', 'Asked anew?'), ask('2')])
    expect(play.read().steps[0]!.outcome).toBe('none')
  })

  it('leaves out no page, whatever it is, and plays on past it', () => {
    const odd = [{ id: 'new', kind: 'made-in-2031', input: { prompt: 'Turn the wheel.' } }, { id: 'long', kind: 'choose-one', input: { prompt: 'Which?', choices: 7 } }] as unknown as PageDoc[]
    const play = new LessonPlay([...odd, ask('1')])
    for (const said of ['Turn the wheel.', 'Which?']) {
      expect(play.standsIn).toBe(true)
      expect(play.read()).toMatchObject({ count: 3, phase: 'read', page: { kind: 'text', input: { body: said } } })
      play.send({ type: 'continue' })
    }
    expect(play.standsIn).toBe(false)
    answer(play, 'yes')
    play.send({ type: 'continue' })
    expect(play.read().phase).toBe('done')
  })

  it('ends only when every page is done, whichever came first', () => {
    const play = new LessonPlay([ask('1'), ask('2')], 1)
    answer(play, 'yes')
    play.send({ type: 'continue' })
    expect(play.read()).toMatchObject({ index: 0, phase: 'ask' })
    answer(play, 'yes')
    play.send({ type: 'continue' })
    expect(play.read(true)).toMatchObject({ phase: 'done', button: 'Next Lesson' })
  })
})

describe('the card', () => {
  const said: string[] = []
  beforeEach(() => { said.length = 0; vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] }) })
  afterEach(() => vi.useRealTimers())
  const open = (scenario: Scenario, still?: number) => {
    const host = devHost(scenario, { say: text => void said.push(text), still })
    render(<CourseCard app={host.app} />)
    act(() => void host.start())
    return host
  }

  it('shows the planned lesson while its pages are arriving', () => {
    const host = open('waiting')
    act(() => host.app.ontoolinputpartial?.({ arguments: {
      courseId: 'planned', chapter: 1, name: 'First Output',
      pages: [{ kind: 'choose-one', prompt: 'What prints?', choices: [{ id: 'a', label: '`Ready`' }] }],
    } }))
    expect(screen.getByText('What prints?')).toBeTruthy()
    expect(screen.getByTestId('arriving-choice-0').querySelector('code')?.textContent).toBe('Ready')
  })

  it('is the lesson, with one key', () => {
    open('made')
    expect(screen.getByText('Slope of a Line')).toBeTruthy()
    expect(screen.getByRole('radio', { name: /Half a metre/ })).toBeTruthy()
    expect(screen.getByTestId('card-publish')).toBeTruthy()
  })

  it('publishes only after Allow, and says so in the chat', async () => {
    open('made')
    fireEvent.click(screen.getByTestId('card-publish'))
    fireEvent.click(await screen.findByTestId('card-allow'))
    await waitFor(() => expect(said[0]).toMatch(/^You may publish "Slope of a Line" now\./))
    expect(screen.queryByTestId('card-publish')).toBeNull()
  })

  it('says when Syntax cannot be reached, and leaves the lesson and Publish where they are', async () => {
    open('offline')
    fireEvent.click(screen.getByTestId('card-publish'))
    expect(await screen.findByText(/Syntax did not answer/)).toBeTruthy()
    expect(screen.queryByTestId('card-allow')).toBeNull()
    expect(screen.getByTestId('card-publish')).toBeTruthy()
  })

  it('offers nothing to press while the course is still being written', () => {
    open('writing', 0.6)
    expect(screen.getByText(/Lesson 1 of 1/)).toBeTruthy()
    expect(screen.queryByTestId('card-publish')).toBeNull()
  })

  it('reads a lesson of a long course when it is opened', async () => {
    open('long')
    fireEvent.click(screen.getByTestId('card-lessons'))
    fireEvent.click(screen.getByRole('button', { name: /Going Downhill 2,/ }))
    expect(await screen.findByText(/goes down 3 for each 1 across/)).toBeTruthy()
  })

  it('shows the words of a page it cannot play and where to play it, and of one that breaks while it is drawn', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const press = vi.fn()
    const broken = ask('breaks', 'Which way?')
    for (const page of [{ id: 'new', kind: 'made-in-2031', input: { prompt: 'Which way?' } } as unknown as PageDoc, broken]) {
      render(<LessonPlayer lessonId="a" lessonName="First" pages={[page]} lessonNumber={1} lessons={1} end={{ label: 'Open in Syntax', press }} />)
      expect(screen.getByTestId('lesson-page').textContent).toBe('Which way?')
      expect(screen.getByText('This page cannot be played here')).toBeTruthy()
      fireEvent.click(screen.getByText('Open in Syntax'))
      expect(screen.getByTestId('lesson-action').textContent).toBe('Continue')
      cleanup()
    }
    expect(press).toHaveBeenCalledTimes(2)
    quiet.mockRestore()
  })

  it("warns of Claude's age rule in Claude only, until the person says not to show it again", () => {
    localStorage.clear()
    sessionStorage.clear()
    open('writing', 0.6)
    fireEvent.click(screen.getByTestId('card-age-never'))
    expect(screen.queryByTestId('card-age-warning')).toBeNull()
    cleanup()
    open('made')
    expect(screen.queryByTestId('card-age-warning')).toBeNull()
    cleanup()
    localStorage.clear()
    const host = devHost('waiting', { say: () => undefined })
    render(<CourseCard app={{ ...host.app, getHostVersion: () => ({ name: 'ChatGPT' }) }} />)
    expect(screen.queryByTestId('card-age-warning')).toBeNull()
  })
})
