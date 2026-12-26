import { useEffect, useRef, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { TextInput } from '../ui/action'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { TextBox } from '../ui/textBox'
import type { Question } from './model'
import { PictureProblem, readyPicture } from './picture'
import { readPicture, removePicture, writePicture } from './store'
import { useBlobAddress } from './usePicture'

export type Asked = Pick<Question, 'name' | 'words' | 'picture'>

/** Puts a question in, or changes one: the teacher's own words, a picture of it, or both. */
export function QuestionSheet({ open, question, onClose, onDone }: { open: boolean; question?: Asked; onClose: () => void; onDone: (asked: Asked) => Promise<void> }) {
  const [name, setName] = useState('')
  const [words, setWords] = useState('')
  const [picture, setPicture] = useState<Blob | null>(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  /** The picture as it was when this opened, so that it is only written when it is another. */
  const before = useRef<Blob | null>(null)
  const address = useBlobAddress(picture)
  const start = useRef(question)
  start.current = question

  useEffect(() => {
    if (!open) return
    const was = start.current
    setName(was?.name ?? '')
    setWords(was?.words ?? '')
    setPicture(null)
    setProblem('')
    setBusy(false)
    before.current = null
    if (!was?.picture) return
    let off = false
    readPicture(was.picture).then(blob => {
      if (off) return
      before.current = blob
      setPicture(blob)
    }, () => undefined)
    return () => { off = true }
  }, [open])

  const take = async (given: File | null | undefined) => {
    if (!given) return
    setProblem('')
    try {
      setPicture(await readyPicture(given))
    } catch (error) {
      setProblem(error instanceof PictureProblem ? error.message : 'That picture could not be added. Try again.')
    }
  }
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
      await onDone({ name: name.trim() || (first.length > 48 ? `${first.slice(0, 47).trimEnd()}…` : first) || 'Question', words: words.trim(), picture: id })
      if (other && old) await removePicture(old).catch(() => undefined)
    } catch {
      setProblem('It could not be saved in this browser. Private windows and a full device do that.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={question ? 'Edit the Question' : 'Add a Question'} width="reading" testId="question-sheet"
      footer={<Key width="full" waiting={!ready} disabled={busy} data-testid="question-save" onClick={() => void save()}>{question ? 'Save' : 'Start'}</Key>}>
      <div
        className="sx-asg-form"
        onPaste={event => {
          const pasted = [...event.clipboardData.files].find(one => one.type.startsWith('image/'))
          if (!pasted) return
          event.preventDefault()
          void take(pasted)
        }}
        onDragOver={event => event.preventDefault()}
        onDrop={event => {
          if (!event.dataTransfer.files.length) return
          event.preventDefault()
          void take(event.dataTransfer.files[0])
        }}
      >
        <TextBox label="The Question" value={words} onChange={setWords} onSubmit={() => void save()} limit={6000} placeholder="Type or paste it exactly as your teacher wrote it" />
        <div className="sx-asg-form-picture">
          {address ? (
            <>
              <img src={address} alt="The question" />
              <div>
                <button type="button" className="sx-asg-quiet" onClick={() => file.current?.click()}>Change Picture</button>
                <button type="button" className="sx-asg-quiet" onClick={() => setPicture(null)}>Remove</button>
              </div>
            </>
          ) : (
            <button type="button" className="sx-asg-form-add" data-testid="question-picture" onClick={() => file.current?.click()}><ImagePlus size={20} strokeWidth={1.9} aria-hidden="true" />Add a Picture of It</button>
          )}
          <input ref={file} type="file" accept="image/*" hidden data-testid="question-file" onChange={event => { void take(event.target.files?.[0]); event.target.value = '' }} />
        </div>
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
