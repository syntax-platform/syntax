import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CodeRun, CodeTask } from '@syntax-platform/course/parts/code/run'
import { setLabEnabled } from '../core/labs'
import { Built } from '../lesson/parts/code/Built'
import { codeInOrder, runnable } from '../lesson/parts/code/runnable'

const ran = vi.hoisted(() => vi.fn<(task: CodeTask, code: string) => CodeRun>())
vi.mock('../lesson/parts/code/runner', () => ({ runCode: async (task: CodeTask, code: string) => ran(task, code) }))
const run = (printed: string[], stopped: CodeRun['stopped'] = null) => ({ code: '', right: true, passed: 0, note: '', printed, more: false, stopped, tests: [] }) as CodeRun

describe('code put together from pieces', () => {
  beforeEach(() => { ran.mockReset(); setLabEnabled('oneRunButton', true) })
  afterEach(() => { cleanup(); setLabEnabled('oneRunButton', false) })
  const settled = () => act(async () => { await new Promise(done => setTimeout(done, 20)) })

  it('knows which lines are code, and in what language', () => {
    expect(codeInOrder(['`pet = "Cat"`', '`    print(pet)`'])).toEqual({ language: 'python', lines: ['pet = "Cat"', '    print(pet)'] })
    expect(codeInOrder(['`let a = 1`', '`console.log(a)`'])?.language).toBe('javascript')
    expect(codeInOrder(['`<p>`', '`Hi`', '`</p>`'])?.language).toBe('html')
    expect(codeInOrder(['`System.out.print("a");`', '`int b = 1;`'])).toBeNull()
    expect(codeInOrder(['Mix the flour', '`print("a")`'])).toBeNull()
  })

  it('leaves out what shows nothing, and what waits for an answer', () => {
    expect(runnable('python', 'print("a")')).toBe('python')
    expect(runnable('python', 'a = 1')).toBeNull()
    expect(runnable('python', 'print(input("Name? "))')).toBeNull()
    expect(runnable('java', 'System.out.println(1)')).toBeNull()
  })

  it('shows what a wrong order does, once it is checked', async () => {
    ran.mockImplementation((_, code) => code.startsWith('print') ? run([], { name: 'NameError', message: "name 'pet' isn't defined", line: 1 }) : run(['Cat']))
    const right = 'pet = "Cat"\nprint(pet)'
    const { rerender } = render(<Built language="python" right={right} code={null} />)
    await settled()
    expect(screen.queryByTestId('code-built')).toBeNull()
    rerender(<Built language="python" right={right} code={'print(pet)\npet = "Cat"'} />)
    await waitFor(() => expect(screen.getByTestId('code-built').textContent).toMatch(/^It Stops.*pet.*line 1/))
    rerender(<Built language="python" right={right} code={right} />)
    await waitFor(() => expect(screen.getByTestId('code-built').textContent).toBe('It PrintsCat'))
  })

  it('says nothing about a piece that cannot run by itself', async () => {
    ran.mockReturnValue(run([], { name: 'NameError', message: "name 'x' isn't defined", line: 1 }))
    render(<Built language="python" right="print(x)" code="print(x)" />)
    await settled()
    expect(screen.queryByTestId('code-built')).toBeNull()
  })

  it('draws a web page, but not a frame with nothing in it', () => {
    const { rerender } = render(<Built language="html" right="<p>Hi</p>" code="<p>Hi</p>" />)
    expect(screen.getByTestId('code-web').getAttribute('srcdoc')).toContain('<p>Hi</p>')
    rerender(<Built language="html" right="<html><body></body></html>" code="<html><body></body></html>" />)
    expect(screen.queryByTestId('code-built')).toBeNull()
  })
})
