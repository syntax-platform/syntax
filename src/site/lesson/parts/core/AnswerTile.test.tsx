import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { AnswerTile } from './AnswerTile'

afterEach(cleanup)

it('a fraction that is drawn as one is still named as it was written', () => {
  const answers = { words: () => <span>1 2</span>, isCut: () => false, open: () => {}, window: null }
  render(<AnswerTile look="right" role="radio" checked testId="half" onPress={() => {}} label="1/2" long={{ answers, index: 0 }} />)
  expect(screen.getByRole('radio', { name: '1/2, right answer' })).toBeTruthy()
})
