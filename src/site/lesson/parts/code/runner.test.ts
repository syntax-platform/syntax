import { rulesOf, WORK_LANGUAGES } from '@syntax-platform/course/languages'
import { expect, it, vi } from 'vitest'
import type { RawRun } from '@syntax-platform/course/parts/code/run'
import type { WorkTask } from '@syntax-platform/course/parts/workspace/run'
import { startLanguage, type Language } from './engine/language'
import { runProgram, warmUp, warmUpWork } from './runner'

vi.mock('./engine/language', () => ({ startLanguage: vi.fn(async () => undefined) }))

it('starts the language of a lesson as it opens, not at the first press of Run', () => {
  for (const language of WORK_LANGUAGES) {
    warmUpWork(rulesOf(language).example)
    expect(startLanguage).toHaveBeenLastCalledWith(rulesOf(language).example)
  }
  warmUp('html')
  expect(startLanguage).toHaveBeenCalledTimes(WORK_LANGUAGES.length)
})

it('lets go at once of someone who stops waiting for a language, and says when a program begins', async () => {
  const raw: RawRun = { printed: ['hi'], more: false, stopped: null, tests: [] }
  let arrives = (_: Language) => {}
  vi.mocked(startLanguage).mockImplementation(() => new Promise(resolve => { arrives = resolve }))
  const task: WorkTask = { language: 'python', files: [{ name: 'main.py', code: 'print("hi")', solution: 'print("hi")' }], tests: [] } as unknown as WorkTask
  const [stop, began] = [new AbortController(), vi.fn()]
  const waiting = runProgram(task, { 'main.py': 'print("hi")' }, [], 1, { signal: stop.signal, onBegin: began })
  stop.abort()
  expect((await waiting).stopped?.name).toBe('Halted')
  expect(began).not.toHaveBeenCalled()

  const next = runProgram(task, { 'main.py': 'print("hi")' }, [], 1, { onBegin: began })
  arrives({ load: async () => undefined, run: async () => raw })
  expect((await next).printed).toEqual(['hi'])
  expect(began).toHaveBeenCalledOnce()
})
