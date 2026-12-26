import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PageDoc } from '@syntax-platform/course'
import { siteCourseKinds } from '../course/kinds'
import { fillsLesson, renderPage } from '../course/pages'
import { showAnswers } from '../lesson/screen/moves'

vi.mock('../core/theme/reducedMotion', () => ({ prefersReducedMotion: () => true }))

/** Pages that are read, or that stand still when the reply comes. A rover's planet stays in sight, where its drive ends.
 *  One that fills the lesson has its reply in itself. */
const READ = new Set(['text', 'passage', 'read-code', 'explain-program', 'drive-rover'])

describe('what was answered, once the reply covers it', () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks() })

  it.each(siteCourseKinds.names().filter(kind => !READ.has(kind) && !fillsLesson(kind)))('%s comes clear of the reply', kind => {
    const page = { id: 'q', kind, input: structuredClone(siteCourseKinds.get(kind)!.example) } as PageDoc
    const { container } = render(<div>{renderPage(page, { answer: { evaluation: 'unsubmitted' }, setAnswer() {} })}</div>)
    const stage = document.createElement('div')
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) { return { bottom: this === stage ? 400 : 500 } as DOMRect })
    showAnswers(stage, container, false)
    expect(stage.scrollTop).toBeGreaterThanOrEqual(100)
  })
})
