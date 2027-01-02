import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { AnswerTile } from './AnswerTile'

afterEach(cleanup)

it('a fraction that is drawn as one is still named as it was written', () => {
  const answers = { words: () => <span>1 2</span>, isCut: () => false, open: () => {}, window: null }
  render(<AnswerTile look="right" role="radio" checked testId="half" onPress={() => {}} label="1/2" long={{ answers, index: 0 }} />)
  expect(screen.getByRole('radio', { name: '1/2, right answer' })).toBeTruthy()
})

it('output on two lines is heard with a pause between them, and one line as it is', () => {
  render(<AnswerTile look={undefined} role="radio" checked={false} testId="two" onPress={() => {}} label={'Welcome\n4'} />)
  render(<AnswerTile look={undefined} role="radio" checked={false} testId="one" onPress={() => {}} label="Welcome 4" />)
  expect(screen.getByRole('radio', { name: 'Welcome, 4' })).toBeTruthy()
  expect(screen.getByRole('radio', { name: 'Welcome 4' })).toBeTruthy()
})
