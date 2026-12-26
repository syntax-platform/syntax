import { render, waitFor } from '@testing-library/react'
import type { PageDoc } from '@syntax-platform/course'
import { expect, it } from 'vitest'
import { CodeView } from './CodeView'
import { fetchReaders } from './reader'

const coloured = (language: 'python' | 'css' | 'java', code: string) => {
  const { container, unmount } = render(<CodeView language={language} code={code} />)
  const found = container.querySelector('[class*="sx-tok-"]') !== null
  unmount()
  return found
}

it('draws code in its colours at once when they were fetched ahead, wherever in the lesson the code stands', async () => {
  // One at a time: vitest cannot load two languages at the same moment.
  await fetchReaders([{ id: 'a', kind: 'choose-one', input: {}, before: [{ figure: { type: 'code', language: 'python', code: 'return 1' } }] }] as unknown as PageDoc[])
  await fetchReaders([{ id: 'b', kind: 'fill-gaps', input: { language: 'css', text: '' } }] as unknown as PageDoc[])
  expect(coloured('python', 'return 1')).toBe(true)
  expect(coloured('css', 'a { color: red }')).toBe(true)
})

it('colours code whose language nobody fetched once it is here', async () => {
  const { container } = render(<CodeView language="java" code="return 1;" />)
  await waitFor(() => expect(container.querySelector('[class*="sx-tok-"]')).not.toBeNull())
})
