import { useEffect, useRef, useState } from 'react'
import { ImagePlus, RotateCw } from 'lucide-react'
import { TextInput } from '../ui/action'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { TextBox } from '../ui/textBox'
import { turnedPart } from './frame'
import { FramePicture } from './FramePicture'
import type { Part, Question } from './model'
import { PictureProblem, readyPicture, turnPicture } from './picture'
import { PicturePart } from './PicturePart'
import { readPicture, removePicture, writePicture } from './store'
import { useGiven } from './useGiven'
import { useBlobAddress } from './usePicture'

export type Asked = Pick<Question, 'name' | 'words' | 'picture' | 'part'>

/** Puts a question in, or changes one: the teacher's own words, a picture of it, or both. */
export function QuestionSheet({ open, question, given, onClose, onDone }: {
  open: boolean
  question?: Asked
  /** A picture it opens with, pasted or let go on the page behind it. */
  given?: File | null
  onClose: () => void
  onDone: (asked: Asked) => Promise<void>
}) {
  const [name, setName] = useState('')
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
  const start = useRef({ question, given })
  start.current = { question, given }
  const main = useRef<HTMLButtonElement>(null)
  /** Only the picture asked for last is taken. */
  const turn = useRef(0)

  useEffect(() => {
    if (!open) return
    const { question: was, given } = start.current
    turn.current += 1
    setName(was?.name ?? '')
    setWords(was?.words ?? '')
    setPicture(null)
    setPart(was?.part ?? null)
    setFraming(false)
    setProblem('')
    setBusy(false)
    before.current = null
    if (given) void latest.current(given)
    if (!was?.picture) return
    let off = false
    readPicture(was.picture).then(blob => {
      if (off) return
      before.current = blob
      setPicture(blob)
    }, () => undefined)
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
  const ready = Boolean(words.trim() || picture)
  const save = async () => {
    if (busy) return
    if (!ready) return setProblem("Type or paste the question, or add a picture of it.")
    setBusy(true)
    setProblem('')
    const old = question?.picture ?? null
    const other = picture !== before.current
    try {
      const id = other ? (picture ? await writePicture(picture) : null) : old
      const first = words.trim().split('\n')[0]!.trim()
      await onDone({ name: name.trim() || (first.length > 48 ? `${first.slice(0, 47).trimEnd()}…` : first) || 'Question', words: words.trim(), picture: id, part: id ? part : null })
      if (other && old) await removePicture(old).catch(() => undefined)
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
    <Sheet open={open} onClose={onClose} title={framing ? 'Drag Round the Question' : question ? 'Edit the Question' : 'Add a Question'} width="reading" testId="question-sheet"
      footer={framing ? (
        <div className="sx-asg-frame-keys">
          <button type="button" className="sx-asg-quiet" aria-label="Turn the picture" title="Turn the picture" disabled={busy} data-testid="frame-turn" onClick={() => { if (picture) void redraw(() => turnPicture(picture), part && turnedPart(part)) }}><RotateCw size={20} strokeWidth={2} aria-hidden="true" /></button>
          {part && <button type="button" className="sx-asg-quiet" data-testid="frame-none" onClick={() => setPart(null)}>No Frame</button>}
          <Key width="full" data-testid="frame-use" onClick={use}>{part ? 'Use This Part' : 'Use the Whole Picture'}</Key>
        </div>
      ) : <Key ref={main} width="full" waiting={!ready} disabled={busy} data-testid="question-save" onClick={() => void save()}>{question ? 'Save' : 'Start'}</Key>}>
      {framing && address && <FramePicture key={address} address={address} part={part} onChange={setPart} onUse={use} />}
      <div className="sx-asg-form" hidden={framing} data-over={over || undefined}>
        {/* Whichever there is leads. */}
        {address ? [pictureField, wordsField] : [wordsField, pictureField]}
        <label className="sx-asg-form-name">
          <span>Name</span>
          <TextInput value={name} maxLength={80} placeholder="Like Handout 4, Question 2" data-testid="question-name" onChange={event => setName(event.target.value)} />
        </label>
        {problem && <p className="sx-asg-problem" role="alert">{problem}</p>}
        <p className="sx-asg-note">It stays on this device. Nobody else sees it.</p>
      </div>
    </Sheet>
  )
}
