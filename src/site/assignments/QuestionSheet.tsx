import { useEffect, useRef, useState } from 'react'
import { ImagePlus, ImageUp, RotateCw } from 'lucide-react'
import { TextInput } from '../ui/action'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { TextBox } from '../ui/textBox'
import { turnedPart } from './frame'
import { FramePicture, type Taken } from './FramePicture'
import type { Part, Question } from './model'
import { PictureProblem, readyPicture, turnPicture } from './picture'
import { PicturePart } from './PicturePart'
import { readPicture, writePicture } from './store'
import { useGiven } from './useGiven'
import { useBlobAddress } from './usePicture'

export type Asked = Pick<Question, 'name' | 'number' | 'words' | 'picture' | 'part'>
/** The assignment a question is added to: the number it most likely has, and the picture the one before it was in. */
export interface Next { name: string; number: string; picture: string | null }

/** Puts a question in, or changes one: the teacher's own words, a picture of it, or both. */
export function QuestionSheet({ open, question, next, taken, given, onClose, onDone }: {
  open: boolean
  question?: Asked
  next?: Next | null
  /** The questions that are framed in the same picture. */
  taken?: readonly Taken[]
  /** A picture it opens with, pasted or let go on the page behind it. */
  given?: File | null
  onClose: () => void
  onDone: (asked: Asked) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [number, setNumber] = useState('')
  const [words, setWords] = useState('')
  const [picture, setPicture] = useState<Blob | null>(null)
  const [part, setPart] = useState<Part | null>(null)
  /** The picture has the sheet to itself, to be framed. */
  const [framing, setFraming] = useState(false)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  /** The picture as it was when this opened, so that it is only written when it is another. */
  const before = useRef<Blob | null>(null)
  const address = useBlobAddress(picture)
  const start = useRef({ question, next, given })
  start.current = { question, next, given }
  const main = useRef<HTMLButtonElement>(null)
  /** Only the picture asked for last is taken. */
  const turn = useRef(0)

  useEffect(() => {
    if (!open) return
    const { question: was, next, given } = start.current
    turn.current += 1
    setName(was?.name ?? next?.name ?? '')
    setNumber(was ? was.number || '1' : next?.number ?? '1')
    setWords(was?.words ?? '')
    setPicture(null)
    setPart(was?.part ?? null)
    setFraming(false)
    setProblem('')
    setBusy(false)
    before.current = null
    if (given) void latest.current(given)
    const kept = was ? was.picture : next?.picture
    if (!kept) return
    let off = false
    // The next question is most often in the same picture, so it opens there.
    if (!was) setFraming(true)
    readPicture(kept).then(blob => {
      if (off) return
      before.current = blob
      setPicture(blob)
      if (!blob) setFraming(false)
    }, () => setFraming(false))
    return () => { off = true }
  }, [open])

  const redraw = async (next: () => Promise<Blob>, part: Part | null) => {
    const mine = (turn.current += 1)
    setProblem('')
    setBusy(true)
    try {
      const blob = await next()
      if (turn.current !== mine) return
      setPicture(blob)
      setPart(part)
      setFraming(true)
    } catch (error) {
      if (turn.current !== mine) return
      setFraming(false)
      setProblem(error instanceof PictureProblem ? error.message : 'That picture could not be added. Try again.')
    }
    setBusy(false)
  }
  const take = (given: File | null | undefined) => (given ? redraw(() => readyPicture(given), null) : undefined)
  const latest = useRef(take)
  latest.current = take
  const over = useGiven(open, take)
  const use = () => {
    if (!busy) setFraming(false)
  }
  // Back from the picture, Enter goes on.
  const framed = useRef(false)
  useEffect(() => {
    if (framed.current && !framing && open) main.current?.focus({ preventScroll: true })
    framed.current = framing
  }, [framing, open])
  const same = picture !== null && picture === before.current
  const ready = Boolean(words.trim() || picture)
  const save = async () => {
    if (busy) return
    if (!ready) return setProblem("Type or paste the question, or add a picture of it.")
    setBusy(true)
    setProblem('')
    const old = (question ? question.picture : next?.picture) ?? null
    const other = picture !== before.current
    try {
      const id = other ? (picture ? await writePicture(picture) : null) : old
      const first = words.trim().split('\n')[0]!.trim()
      await onDone({ number: number.trim() || '1', name: name.trim() || (first.length > 48 ? `${first.slice(0, 47).trimEnd()}…` : first) || 'Question', words: words.trim(), picture: id, part: id ? part : null })
    } catch {
      setProblem('It could not be saved in this browser. Private windows and a full device do that.')
    } finally {
      setBusy(false)
    }
  }

  const wordsField = (
    <TextBox key="words" label="The Question" value={words} onChange={setWords} onSubmit={() => void save()} limit={6000} placeholder="Type or paste it exactly as your teacher wrote it" />
  )
  const pictureField = (
    <div key="picture" className="sx-asg-form-picture">
      {address ? (
        <>
          <PicturePart address={address} part={part} high={260} />
          <div>
            <button type="button" className="sx-asg-quiet" data-testid="question-frame" onClick={() => setFraming(true)}>{part ? 'Move the Frame' : 'Frame a Part'}</button>
            <button type="button" className="sx-asg-quiet" aria-label="Change the picture" onClick={() => file.current?.click()}>Change</button>
            <button type="button" className="sx-asg-quiet" aria-label="Remove the picture" onClick={() => { setPicture(null); setPart(null) }}>Remove</button>
          </div>
        </>
      ) : (
        <button type="button" className="sx-asg-form-add" data-testid="question-picture" onClick={() => file.current?.click()}><ImagePlus size={20} strokeWidth={1.9} aria-hidden="true" />Add a Picture of It</button>
      )}
      <input ref={file} type="file" accept="image/*" hidden data-testid="question-file" onChange={event => { void take(event.target.files?.[0]); event.target.value = '' }} />
    </div>
  )

  return (
    <Sheet open={open} onClose={onClose} title={framing ? 'Drag Round the Question' : question ? 'Edit the Question' : next ? 'Add a Question' : 'Add an Assignment'} width="reading" testId="question-sheet"
      footer={framing ? (
        <div className="sx-asg-frame-keys">
          {next && same
            ? <button type="button" className="sx-asg-quiet" aria-label="Use another picture" title="Use another picture" data-testid="frame-other" onClick={() => file.current?.click()}><ImageUp size={20} strokeWidth={2} aria-hidden="true" /></button>
            : <button type="button" className="sx-asg-quiet" aria-label="Turn the picture" title="Turn the picture" disabled={busy} data-testid="frame-turn" onClick={() => { if (picture) void redraw(() => turnPicture(picture), part && turnedPart(part)) }}><RotateCw size={20} strokeWidth={2} aria-hidden="true" /></button>}
          {part && <button type="button" className="sx-asg-quiet" data-testid="frame-none" onClick={() => setPart(null)}>No Frame</button>}
          <Key width="full" data-testid="frame-use" onClick={use}>{part ? 'Use This Part' : 'Use the Whole Picture'}</Key>
        </div>
      ) : <Key ref={main} width="full" waiting={!ready} disabled={busy} data-testid="question-save" onClick={() => void save()}>{question ? 'Save' : next ? 'Add' : 'Start'}</Key>}>
      {framing && address && <FramePicture key={address} address={address} part={part} taken={same ? taken : undefined} onChange={setPart} onUse={use} />}
      <div className="sx-asg-form" hidden={framing} data-over={over || undefined}>
        {/* Whichever there is leads. */}
        {address ? [pictureField, wordsField] : [wordsField, pictureField]}
        <div className="sx-asg-form-names">
          {!next && (
            <label className="sx-asg-form-name">
              <span>Assignment</span>
              <TextInput value={name} maxLength={80} placeholder="Like Handout 4" data-testid="question-name" onChange={event => setName(event.target.value)} />
            </label>
          )}
          <label className="sx-asg-form-name" data-short="">
            <span>Number</span>
            <TextInput value={number} maxLength={8} autoComplete="off" autoCapitalize="none" data-testid="question-number" onChange={event => setNumber(event.target.value)} onFocus={event => event.target.select()} />
          </label>
        </div>
        {problem && <p className="sx-asg-problem" role="alert">{problem}</p>}
        <p className="sx-asg-note">It stays on this device. Nobody else sees it.</p>
      </div>
    </Sheet>
  )
}
