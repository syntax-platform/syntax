import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ConnectAiButton } from './ConnectAiButton'
import { closeCanvas, useCanvasIntent } from './canvasState'

function IntentProbe() {
  const intent = useCanvasIntent()
  return <span data-testid="intent">{intent ? intent.kind : 'closed'}</span>
}

describe('the AI button', () => {
  afterEach(() => {
    act(() => closeCanvas())
    cleanup()
  })

  it('opens Syntax Canvas to connect an AI', () => {
    render(
      <>
        <ConnectAiButton />
        <IntentProbe />
      </>,
    )
    const button = screen.getByTestId('connect-ai')
    expect(button.getAttribute('aria-label')).toBe('Make a course with your AI')
    expect(button.querySelectorAll('img')).toHaveLength(3)
    fireEvent.click(button)
    expect(screen.getByTestId('intent').textContent).toBe('connect-ai')
  })
})

import { buildJobs, QUIET_MS, type CourseLog } from '../../ai/jobs'
import { placeWords, stepWords } from '../../ai/stepWords'
import type { WireChange } from '../../ai/wire'

const edit = (version: number, ops: WireChange['ops'], extra: Partial<WireChange> = {}): WireChange => ({
  version, kind: 'edit', undoes: null, actor: { kind: 'ai', id: 'me', runId: 'run-1' }, summary: null, ops, createdAt: 1000 + version, ...extra,
})

const log = (changes: WireChange[], status = 'running'): CourseLog => ({
  id: 'c1', name: 'Slope', version: 9,
  outline: { version: 9, schemaVersion: 1, kind: 'course', id: 'c1', name: 'Slope', levelSize: 4, warnings: [], lessons: [{ id: 'l1', name: 'Rise and Run', pages: [{ id: 'p1', kind: 'text', task: 'Read' }, { id: 'p2', kind: 'text', task: 'Read' }] }] },
  runs: [{ id: 'run-1', actorId: 'me', aiName: 'Claude', job: null, status, summary: 'Writing a question', startedAt: 1000, endedAt: null }],
  changes,
})

describe('what an AI did, in plain words', () => {
  it('names each change and where it landed', () => {
    const added = edit(2, [{ op: 'page.add', args: { lessonId: 'l1', page: { id: 'p2' } } }])
    expect(stepWords(added)).toBe('Added a page')
    expect(stepWords(edit(3, [{ op: 'batch', args: { calls: [{ op: 'page.set', args: {} }, { op: 'page.set', args: {} }] } }]))).toBe('Changed 2 pages')
    const [job] = buildJobs([log([added])], 'me', new Set(), 1100)
    expect(job!.aiName).toBe('Claude')
    expect(job!.state).toBe('working')
    expect(job!.canUndo).toBe(true)
    expect(placeWords(job!.steps[0]!.place)).toBe('Page 2 in Rise and Run')
  })

  it('leaves out edits already undone, and calls a silent job stopped', () => {
    const changes = [edit(2, [{ op: 'page.set', args: { lessonId: 'l1', pageId: 'p1' } }]), edit(3, [], { kind: 'undo', undoes: 2, actor: { kind: 'person', id: 'me' } })]
    expect(buildJobs([log(changes)], 'me', new Set(), 1100)).toHaveLength(0)
    const [quiet] = buildJobs([log(changes.slice(0, 1))], 'someone else', new Set(), 1002 + QUIET_MS + 1)
    expect(quiet!.state).toBe('stopped')
    expect(quiet!.canUndo).toBe(false)
  })
})
