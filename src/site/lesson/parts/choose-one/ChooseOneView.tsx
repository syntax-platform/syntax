// Choose one answer: how it is drawn. The rules are in declaration.ts; nothing here decides anything.
//
// Each option is a real radio button inside its label, so a keyboard, a screen reader and a plain
// click all reach it with no help: Tab enters the group, the arrow keys move the choice, and the
// whole row is the target.
//
// The arrow keys are handled here and not left to the browser, because browsers disagree: one stops
// at the last option where the others go round to the first. Here they always go round, and they
// skip an option that is out of play.
import type { KeyboardEvent } from 'react'
import { isSettled } from '../core/contract'
import { Rich } from '../core/Rich'
import type { ViewProps } from '../core/view'
import type { ChooseOneInput, ChooseOneState } from './declaration'
import { Cross, Tick } from '../core/Marks'

type Mark = 'none' | 'chosen' | 'right' | 'wrong' | 'answer' | 'out'

const SPOKEN: Record<Mark, string | null> = {
  none: null,
  chosen: null,
  right: 'right',
  wrong: 'wrong',
  answer: 'the answer',
  out: 'ruled out',
}

function Glyph({ mark }: { mark: Mark }) {
  if (mark === 'right' || mark === 'answer') return <Tick />
  if (mark === 'wrong' || mark === 'out') return <Cross />
  return null
}

export function ChooseOneView({ input, state, standing, act, promptId, name }: ViewProps<ChooseOneInput, ChooseOneState>) {
  const judgedWrong = standing === 'wrong-retry' || standing === 'wrong-final'
  const final = isSettled(standing)
  const lockedOut = (id: string) => final || state.out.includes(id) || (judgedWrong && state.chosen === id)
  const onKey = (event: KeyboardEvent<HTMLFieldSetElement>) => {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0
    const from = event.target instanceof HTMLInputElement ? event.target.value : null
    if (!step || from === null) return
    event.preventDefault()
    const open = input.options.map(o => o.id).filter(id => !lockedOut(id))
    if (!open.length) return
    const at = open.indexOf(from)
    const next = open[at < 0 ? (step > 0 ? 0 : open.length - 1) : (at + step + open.length) % open.length]!
    act({ action: 'choose', option: next })
    for (const radio of event.currentTarget.querySelectorAll('input')) if (radio.value === next) radio.focus()
  }
  return (
    <fieldset className="sx-choices" data-layout={input.layout} aria-labelledby={promptId} onKeyDown={onKey}>
      {input.options.map(option => {
        const chosen = state.chosen === option.id
        const mark: Mark = state.out.includes(option.id)
          ? 'out'
          : !chosen
            ? 'none'
            : standing === 'right'
              ? 'right'
              : judgedWrong
                ? 'wrong'
                : standing === 'shown'
                  ? 'answer'
                  : 'chosen'
        const locked = lockedOut(option.id)
        const spoken = SPOKEN[mark]
        return (
          <label key={option.id} className="sx-choice" data-mark={mark} data-locked={locked ? '' : undefined} data-option={option.id}>
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={chosen}
              disabled={locked}
              onChange={() => act({ action: 'choose', option: option.id })}
            />
            <span className="sx-choice-dot" aria-hidden="true"><Glyph mark={mark} /></span>
            <span className="sx-choice-text">
              <Rich text={option.text} />
              {spoken && <span className="sx-sr">, {spoken}</span>}
            </span>
          </label>
        )
      })}
    </fieldset>
  )
}
