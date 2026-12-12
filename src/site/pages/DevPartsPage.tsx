import { useState } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import { taskFor } from '../course/pages'
import { EMPTY_ANSWER, type PageAnswer } from '../course/pageTypes'
import { ChooseManyPage } from '../lesson/parts/choose-many/ChooseMany'
import { MatchPairsPage } from '../lesson/parts/match-pairs/MatchPairs'
import { PutInOrderPage } from '../lesson/parts/put-in-order/PutInOrder'
import './devParts.css'

const MANY = {
  prompt: 'Which of these numbers are even?',
  choices: [
    { id: 'two', label: '2' },
    { id: 'three', label: '3' },
    { id: 'four', label: '4' },
  ],
  answers: ['two', 'four'],
  why: '2 and 4 can be split into twos. 3 cannot.',
}

const PAIRS = {
  prompt: 'Match each rise and run with its slope.',
  pairs: [
    { id: 'half', left: 'How far the line rises for each step it runs right.', right: '1/2' },
    { id: 'one', left: 'Rise 3, run 3', right: '1' },
    { id: 'two', left: 'Rise 6, run 3', right: '2' },
  ],
  why: 'Slope is rise over run, in lowest terms.',
}

const ORDER = {
  prompt: 'Put these steps in order.',
  items: [
    { id: 'rise', label: 'Read the rise' },
    { id: 'run', label: 'Read the run' },
    { id: 'divide', label: 'Divide rise by run' },
  ],
  why: 'Slope is rise over run, so you read both before you divide.',
}

function doc(id: string, kind: string, input: unknown): PageDoc {
  return { id, kind, input }
}

function Still({ id, page, answer }: { id: string; page: PageDoc; answer: PageAnswer }) {
  const View = page.kind === 'choose-many' ? ChooseManyPage : page.kind === 'match-pairs' ? MatchPairsPage : PutInOrderPage
  return (
    <section className="sx-parts-state" data-testid={id}>
      <h2>{taskFor(page)}</h2>
      <View page={page} context={{ answer, setAnswer: () => {} }} />
    </section>
  )
}

function Live() {
  const [many, setMany] = useState<PageAnswer>(EMPTY_ANSWER)
  const [pairs, setPairs] = useState<PageAnswer>(EMPTY_ANSWER)
  const [order, setOrder] = useState<PageAnswer>(EMPTY_ANSWER)
  const manyPage = doc('live-many', 'choose-many', MANY)
  const pairsPage = doc('live-pairs', 'match-pairs', PAIRS)
  const orderPage = doc('live-order', 'put-in-order', ORDER)
  return (
    <div className="sx-parts-live" data-testid="parts-live">
      <section>
        <h2>{taskFor(manyPage)}</h2>
        <ChooseManyPage page={manyPage} context={{ answer: many, setAnswer: setMany }} />
        <button type="button" className="sx-parts-tool" onClick={() => setMany(current => ({ ...current, evaluation: 'revealed' }))}>Show the Answer</button>
      </section>
      <section>
        <h2>{taskFor(pairsPage)}</h2>
        <MatchPairsPage page={pairsPage} context={{ answer: pairs, setAnswer: setPairs }} />
        <button type="button" className="sx-parts-tool" onClick={() => setPairs(current => ({ ...current, evaluation: 'revealed' }))}>Show the Answer</button>
      </section>
      <section>
        <h2>{taskFor(orderPage)}</h2>
        <PutInOrderPage page={orderPage} context={{ answer: order, setAnswer: setOrder }} />
        <button type="button" className="sx-parts-tool" onClick={() => setOrder(current => ({ ...current, evaluation: 'revealed' }))}>Show the Answer</button>
      </section>
    </div>
  )
}

export function DevPartsPage() {
  const many = doc('many', 'choose-many', MANY)
  const pairs = doc('pairs', 'match-pairs', PAIRS)
  const order = doc('order', 'put-in-order', ORDER)
  return (
    <main className="sx-parts" data-testid="page-dev-parts">
      <h1>Questions</h1>
      <Live />
      <Still id="parts-many-rest" page={many} answer={EMPTY_ANSWER} />
      <Still id="parts-many-picked" page={many} answer={{ ...EMPTY_ANSWER, picked: ['two', 'four'] }} />
      <Still id="parts-many-right" page={many} answer={{ evaluation: 'correct', picked: ['two', 'four'] }} />
      <Still id="parts-many-wrong" page={many} answer={{ evaluation: 'incorrect-retry', picked: ['three'] }} />
      <Still id="parts-many-revealed" page={many} answer={{ evaluation: 'revealed', picked: ['three'] }} />
      <Still id="parts-match-rest" page={pairs} answer={EMPTY_ANSWER} />
      <Still id="parts-match-locked" page={pairs} answer={{ ...EMPTY_ANSWER, links: { half: 'two' } }} />
      <Still id="parts-match-right" page={pairs} answer={{ evaluation: 'correct', links: { half: 'half', one: 'one', two: 'two' } }} />
      <Still id="parts-match-wrong" page={pairs} answer={{ evaluation: 'incorrect-retry', links: { half: 'two', one: 'one', two: 'half' } }} />
      <Still id="parts-match-revealed" page={pairs} answer={{ evaluation: 'revealed', links: { half: 'two', one: 'one', two: 'half' } }} />
      <Still id="parts-order-rest" page={order} answer={EMPTY_ANSWER} />
      <Still id="parts-order-wrong" page={order} answer={{ evaluation: 'incorrect-retry', order: ['run', 'rise', 'divide'] }} />
      <Still id="parts-order-revealed" page={order} answer={{ evaluation: 'revealed', order: ['run', 'rise', 'divide'] }} />
    </main>
  )
}
