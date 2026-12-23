import { useState } from 'react'
import type { ChangeName } from './contract'
import { TextInput } from '../ui/action'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { CapsuleControl } from '../ui/tabs/CapsuleControl'
import { TextBox } from '../ui/textBox'

export interface Ask {
  title: string
  /** What happens, in a sentence. */
  body: string
  /** The words on the key that does it. */
  does: string
  name: ChangeName
  input: Record<string, unknown>
  said: string
  /** Asks why. The person it is about may read the answer. */
  reason?: boolean
  /** It gives something, so its key is not red. */
  calm?: boolean
  /** Asks how long. */
  length?: boolean
  /** A word to write first, for what cannot be undone. */
  write?: string
}

const LENGTHS = [
  { value: '1', label: '1 Day' },
  { value: '7', label: '7 Days' },
  { value: '30', label: '30 Days' },
  { value: 'ever', label: 'No End' },
] as const
type Length = (typeof LENGTHS)[number]['value']

/** The one question the portal asks before a serious change. */
export function AskSheet({ ask, onClose, act }: { ask: Ask | null; onClose: () => void; act: (name: ChangeName, input: object, said: string) => Promise<boolean> }) {
  return <Question key={ask ? `${ask.name} ${JSON.stringify(ask.input)}` : 'none'} ask={ask} onClose={onClose} act={act} />
}

function Question({ ask, onClose, act }: Parameters<typeof AskSheet>[0]) {
  const [reason, setReason] = useState('')
  const [length, setLength] = useState<Length>('7')
  const [written, setWritten] = useState('')
  const [busy, setBusy] = useState(false)
  const [missing, setMissing] = useState<string | null>(null)

  const go = async () => {
    if (!ask || busy) return
    if (ask.reason && reason.trim().length < 3) return setMissing('Say why first.')
    if (ask.write && written.trim().toLowerCase() !== ask.write.toLowerCase()) return setMissing(`Write ${ask.write} first.`)
    setBusy(true)
    const done = await act(ask.name, {
      ...ask.input,
      ...(ask.reason ? { reason: reason.trim() } : {}),
      ...(ask.length && length !== 'ever' ? { days: Number(length) } : {}),
    }, ask.said)
    setBusy(false)
    if (done) onClose()
  }

  return (
    <Sheet
      open={ask !== null}
      onClose={onClose}
      title={ask?.title ?? ''}
      testId="admin-ask"
      footer={
        <>
          <Key size="small" width="words" tone="quiet" onClick={onClose}>Cancel</Key>
          <Key size="small" width="words" tone={ask?.calm ? 'ink' : 'danger'} aria-busy={busy || undefined} data-testid="admin-ask-do" onClick={() => void go()}>{ask?.does}</Key>
        </>
      }
    >
      {ask && (
        <div className="adm-ask">
          <p>{ask.body}</p>
          {ask.length && <CapsuleControl choices={LENGTHS} value={length} onChange={setLength} ariaLabel="How Long" testId="admin-ask-length" />}
          {ask.reason && <TextBox label="Why" value={reason} limit={300} onChange={next => { setReason(next); setMissing(null) }} onSubmit={() => void go()} hint="They can read this." />}
          {ask.write && (
            <label className="adm-ask-write">
              <span>Write {ask.write} to go on</span>
              <TextInput value={written} autoComplete="off" autoCapitalize="none" data-testid="admin-ask-write" onChange={event => { setWritten(event.target.value); setMissing(null) }} />
            </label>
          )}
          <p className="adm-ask-missing" role="alert">{missing}</p>
        </div>
      )}
    </Sheet>
  )
}
