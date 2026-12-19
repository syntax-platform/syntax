// Every kind of question in every state, beside the graph, so each can be judged against it. The
// first frame of each row is the real thing with the lesson's own rules; the others are held still.
import { useState } from 'react'
import { LessonEngine, startValues, type PageDoc, type PlotInput } from '@syntax-platform/course'
import { canDrawPage, pageContext, renderPage } from '../course/pages'
import { EMPTY_ANSWER, type PageAnswer } from '../course/pageTypes'
import { siteCourseKinds } from '../course/kinds'
import { noteFor } from '../lesson/screen/Note'
import { buildFromTiles, tileId, type BuildFromTilesInput } from '../lesson/parts/build-from-tiles'
import { keypadEntry, type KeypadInput } from '../lesson/parts/keypad'
import { Key } from '../ui/key'
import './devParts.css'

type State = 'chosen' | 'right' | 'wrong'
interface Type { id: string; name: string; page: PageDoc; answers: Record<State, PageAnswer> }

const example = (kind: string) => structuredClone(siteCourseKinds.get(kind)!.example)
const page = (kind: string): PageDoc => ({ id: `parts-${kind}`, kind, input: example(kind) })
const held = (value: unknown): PageAnswer => ({ value, evaluation: 'unsubmitted' })
const right = (value: unknown): PageAnswer => ({ value, evaluation: 'correct' })
const wrong = (value: unknown): PageAnswer => ({ value, evaluation: 'incorrect-retry' })

function tiles(input: BuildFromTilesInput, key: string) {
  const spaces = buildFromTiles.begin(input).spaces.map((_, i) => {
    const at = key.split('.')[i]
    return at === undefined ? null : tileId(Number(at))
  })
  return { spaces, tried: [] }
}
function typed(input: KeypadInput, entry: string[]) {
  return { ...keypadEntry.begin(input), entry, cursor: { path: [], at: entry.length } }
}

function types(): Type[] {
  const plot = page('plot')
  const start = startValues(plot.input as PlotInput)
  const tile = page('build-from-tiles')
  const tileInput = tile.input as BuildFromTilesInput & { worked: { right: string[]; table: Record<string, { is: string }> } }
  const miss = Object.keys(tileInput.worked.table).find(key => tileInput.worked.table[key]!.is === 'wrong')!
  const pad = page('keypad')
  const padInput = pad.input as KeypadInput
  return [
    { id: 'graph', name: 'Graph', page: plot, answers: { chosen: held({ ...start, m: 0.5 }), right: right({ ...start, m: 1, b: 1 }), wrong: wrong({ ...start, m: 0.5 }) } },
    { id: 'one', name: 'Choose One', page: page('choose-one'), answers: { chosen: held('two'), right: right('half'), wrong: wrong('two') } },
    { id: 'many', name: 'Choose Many', page: page('choose-many'), answers: { chosen: held(['two']), right: right(['two', 'four']), wrong: wrong(['two', 'three']) } },
    { id: 'match', name: 'Match Pairs', page: page('match-pairs'), answers: { chosen: held({ half: 'one' }), right: right({ half: 'half', one: 'one', two: 'two' }), wrong: wrong({ half: 'one', one: 'half', two: 'two' }) } },
    { id: 'order', name: 'Put in Order', page: page('put-in-order'), answers: { chosen: held(['run', 'rise', 'divide']), right: right(['rise', 'run', 'divide']), wrong: wrong(['run', 'rise', 'divide']) } },
    { id: 'tiles', name: 'Build From Tiles', page: tile, answers: { chosen: held(tiles(tileInput, tileInput.worked.right[0]!.split('.')[0]!)), right: right(tiles(tileInput, tileInput.worked.right[0]!)), wrong: wrong(tiles(tileInput, miss)) } },
    { id: 'keypad', name: 'Keypad', page: pad, answers: { chosen: held(typed(padInput, ['2', '1'])), right: right(typed(padInput, padInput.worked.shown as string[])), wrong: wrong(typed(padInput, ['3', '0'])) } },
  ]
}

/** The real thing: the lesson's own rules, its Check and Try Again, and what it says back. */
function Live({ doc }: { doc: PageDoc }) {
  const [engine, setEngine] = useState(() => new LessonEngine([doc], siteCourseKinds, { drawable: canDrawPage }))
  const [reading, setReading] = useState(() => engine.read())
  const send = (action: Parameters<LessonEngine['send']>[0]) => setReading(engine.send(action))
  const words = noteFor(reading)
  const press = () => {
    if (reading.button === 'Check') send({ type: 'check' })
    else if (reading.button === 'Try Again') send({ type: 'try-again' })
    else {
      const fresh = new LessonEngine([doc], siteCourseKinds, { drawable: canDrawPage })
      setEngine(fresh)
      setReading(fresh.read())
    }
  }
  const label = reading.button === 'Check' || reading.button === 'Try Again' ? reading.button : 'Start Again'
  return (
    <>
      <div className="sx-lesson-page" key={reading.visit}>{reading.page ? renderPage(reading.page, pageContext(reading, send)) : null}</div>
      <div className="sx-parts-say" data-tone={words?.tone} role="status">
        {words ? <><b>{words.title}</b> {words.body}</> : null}
      </div>
      <Key width="full" size="small" tone={reading.phase === 'right' ? 'right' : 'ink'} waiting={reading.button === 'Check' && !reading.canCheck} onClick={press}>{label}</Key>
    </>
  )
}

const STATES: { id: 'rest' | State; name: string }[] = [
  { id: 'rest', name: 'At Rest' }, { id: 'chosen', name: 'Chosen' }, { id: 'right', name: 'Right' }, { id: 'wrong', name: 'Not Yet' },
]

export function DevPartsPage() {
  const [all] = useState(types)
  return (
    <main className="sx-parts" data-testid="page-dev-parts">
      <h1>Questions</h1>
      <p className="sx-parts-lead">Every kind of question, beside the graph. The first frame of each row can be played.</p>
      {all.map(type => (
        <section key={type.id} className="sx-parts-type" aria-labelledby={`parts-${type.id}`}>
          <h2 id={`parts-${type.id}`}>{type.name}</h2>
          <div className="sx-parts-row">
            <figure className="sx-parts-cell" data-testid={`parts-${type.id}-live`}>
              <figcaption>Try It</figcaption>
              <Live doc={type.page} />
            </figure>
            {STATES.map(state => (
              <figure key={state.id} className="sx-parts-cell" data-testid={`parts-${type.id}-${state.id}`} inert>
                <figcaption>{state.name}</figcaption>
                <div className="sx-lesson-page">
                  {renderPage(type.page, {
                    answer: state.id === 'rest' ? EMPTY_ANSWER : type.answers[state.id],
                    tried: state.id === 'wrong' ? [type.answers.wrong.value] : [],
                    setAnswer: () => {},
                    act: () => {},
                  })}
                </div>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </main>
  )
}
