// Whoever opens the typed sheet again may want it to come first. They are asked the second time, and not again unless they say so.
import { useState } from 'react'
import { readJson, writeText } from '../../../core/storage/device'
import { notify } from '../../../notice/notify'
import { ConfirmDialog } from '../../../ui/dialog'

const KEY = 'syntax.solve-digitally.v1'
const ASK_FROM = 2
interface Opens { times: number; settled: boolean }
function read(): Opens {
  const kept = readJson(KEY) as Partial<Opens> | null
  return { times: typeof kept?.times === 'number' ? kept.times : 0, settled: kept?.settled === true }
}

/** Counts one more opening of the typed sheet, and says whether to ask. */
export function openedDigitally(): boolean {
  const { times, settled } = read()
  writeText(KEY, JSON.stringify({ times: times + 1, settled }))
  return !settled && times + 1 >= ASK_FROM
}

export function MakeDefault({ open, onAnswer }: { open: boolean; onAnswer: (yes: boolean) => void }) {
  const [never, setNever] = useState(true)
  const answer = (yes: boolean) => {
    if (yes || never) writeText(KEY, JSON.stringify({ ...read(), settled: true }))
    onAnswer(yes)
    if (yes) notify('Questions now open digitally. Change it in the three dots or Settings.')
  }
  return (
    <ConfirmDialog open={open} title="Make Digital the Default?" body="Questions like this one would open ready to type." confirmLabel="Yes" cancelLabel="No" onConfirm={() => answer(true)} onCancel={() => answer(false)}
      tick={{ label: "Don't Show Again", on: never, onChange: setNever }} testId="make-digital-default" />
  )
}
