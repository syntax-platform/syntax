import { useEffect, useRef, useState } from 'react'
import { useAccount } from '../account'
import { CourseCover } from '../components/CourseCover'
import { logInfo, logWarn } from '../core/log'
import { syncCoursesWithServer } from '../courses/account'
import { readCourseFile } from '../courses/courseFile'
import { addressIn, foundInFile, openCourseLink, type FoundCourse } from '../courses/courseLink'
import { readSavedCourses } from '../courses/saved'
import { connectPath } from '../create/createPlace'
import type { NavigateOptions } from '../shell/place'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { markHasHadCourse } from '../welcome/hadCourse'
import { plainCover } from './tabs/installedItems'
import './addCourse.css'

export interface AddCourseSheetProps {
  open: boolean
  isOffline: boolean
  onClose: () => void
  onNavigate: (path: string, options?: NavigateOptions) => void
  onNotice?: (message: string, action?: { label: string; onPress: () => void }) => void
}

/** What was found, waiting for the person to say yes. */
type Shown = { kind: 'found'; course: FoundCourse; from: 'file' | 'link' } | { kind: 'have'; id: string; name: string }

/** How long typing rests before the link is looked up. A pasted one is looked up at once. */
const TYPING_RESTS = 600

const coursePath = (id: string) => `/course/${encodeURIComponent(id)}`

/** The one place to add a course: a link or a file. One an AI made arrives by itself, so here it only leads to connecting it. */
export function AddCourseSheet({ open, isOffline, onClose, onNavigate, onNotice }: AddCourseSheetProps) {
  const account = useAccount()
  const fileInput = useRef<HTMLInputElement>(null)
  const pasted = useRef(false)
  const resting = useRef<number | undefined>(undefined)
  /** Counts what was asked, so only the answer to the last question is shown. */
  const asked = useRef(0)
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [shown, setShown] = useState<Shown | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  // Each opening starts clean; while it leaves it keeps what it showed.
  useEffect(() => {
    if (!open) return
    setLink('')
    setBusy(false)
    setShown(null)
    setProblem(null)
    // A course an AI just made is fetched without anyone asking for it.
    let here = true
    const before = new Set(readSavedCourses().map(record => record.id))
    void syncCoursesWithServer().then(reached => {
      const added = readSavedCourses().filter(record => !before.has(record.id))
      logInfo('add', 'add.account_checked', 'Asked the account for new courses.', { reached, added: added.length })
      if (!added.length) return
      markHasHadCourse()
      if (!here) return
      const [first] = added
      if (added.length === 1) onNotice?.(`${first!.name} is in your Library`, { label: 'Open', onPress: () => onNavigate(coursePath(first!.id), { replace: true }) })
      else onNotice?.(`${added.length} new courses are in your Library`)
    })
    return () => {
      here = false
      asked.current++
      window.clearTimeout(resting.current)
    }
  }, [open])

  const clear = () => {
    asked.current++
    window.clearTimeout(resting.current)
    setBusy(false)
    setShown(null)
    setProblem(null)
  }

  const chooseFile = async (file: File | null) => {
    if (!file) return
    clear()
    const read = await readCourseFile(file)
    if (!read.ok) {
      logWarn('add', 'add.file_invalid', 'Selected file is not a valid Syntax course.', { errors: read.errors })
      setProblem("This file isn't a Syntax course. Choose another file.")
      return
    }
    setShown({ kind: 'found', course: foundInFile(read.course, 'file'), from: 'file' })
  }

  const look = async (text: string) => {
    clear()
    if (!text.trim()) return
    const mine = asked.current
    setBusy(true)
    const answer = await openCourseLink(text, account?.email)
    if (mine !== asked.current) return
    setBusy(false)
    if (answer.kind === 'problem') setProblem(answer.say)
    else if (answer.kind === 'have') setShown(answer)
    else setShown({ ...answer, from: 'link' })
  }

  const changeLink = (text: string) => {
    setLink(text)
    clear()
    if (pasted.current) void look(text)
    else if (addressIn(text)) resting.current = window.setTimeout(() => void look(text), TYPING_RESTS)
    pasted.current = false
  }

  const add = (course: FoundCourse, from: 'file' | 'link', start: boolean) => {
    const added = course.add()
    if (!added.ok) {
      logWarn('add', 'add.install_failed', `Could not add ${course.name}.`, { id: course.id, error: added.error })
      setProblem(added.error)
      return
    }
    markHasHadCourse()
    logInfo('add', 'add.item_added', `Added ${course.name}.`, { id: added.id, kind: 'course', source: from })
    const lesson = `${coursePath(added.id)}/lesson/${encodeURIComponent(added.firstLessonId)}`
    if (start) {
      onNotice?.(`${course.name} added`)
      onNavigate(lesson, { replace: true })
    } else {
      onNotice?.(`${course.name} added`, { label: 'Start', onPress: () => onNavigate(lesson) })
      onNavigate(`/library?added=${encodeURIComponent(added.id)}`, { replace: true })
    }
  }

  const found = shown?.kind === 'found' ? shown : null

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add a Course"
      testId="add-course"
      footer={found ? (
        <div className="sx-add-keys">
          <Key tone="quiet" size="small" width="full" data-testid="add-import-add-only" onClick={() => add(found.course, found.from, false)}>Add</Key>
          <Key size="small" width="full" data-testid="add-import-add-start" onClick={() => add(found.course, found.from, true)}>Add and Start</Key>
        </div>
      ) : shown?.kind === 'have' ? (
        <Key size="small" width="full" data-testid="add-open-course" onClick={() => onNavigate(coursePath(shown.id), { replace: true })}>Open Course</Key>
      ) : undefined}
    >
      {shown ? (
        <div className="sx-add" data-testid="add-import-preview">
          <div className="sx-add-found">
            <div className="sx-add-cover">
              <CourseCover
                course={plainCover(shown.kind === 'found' ? shown.course : shown)}
                showProgressLine={false}
              />
            </div>
            <div>
              <p className="sx-add-name">{shown.kind === 'found' ? shown.course.name : shown.name}</p>
              <p className="sx-add-muted">
                {shown.kind === 'have' ? 'Already in your Library.' : shown.course.author ? `By ${shown.course.author}` : 'No maker named'}
              </p>
            </div>
          </div>
          {found?.course.quietLine && <p className="sx-add-muted">{found.course.quietLine}</p>}
          {found?.course.changed && <p className="sx-add-muted" data-testid="add-import-changed">{found.course.changed}</p>}
          {problem && <p className="sx-add-problem" role="alert" data-testid="add-import-error">{problem}</p>}
          <button type="button" className="sx-add-text" data-testid="add-back" onClick={() => { setLink(''); clear() }}>Add Something Else</button>
        </div>
      ) : (
        <div className="sx-add">
          <form
            className="sx-add-link"
            onSubmit={event => {
              event.preventDefault()
              void look(link)
            }}
          >
            <input
              type="text"
              inputMode="url"
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              value={link}
              onPaste={() => { pasted.current = true }}
              onChange={event => changeLink(event.target.value)}
              placeholder="Paste a Course Link"
              aria-label="Course Link"
              className="sx-add-input"
              data-testid="add-link-input"
            />
            <span className="sx-add-looking" role="status">{busy ? 'Looking' : ''}</span>
          </form>
          {problem && <p className="sx-add-problem" role="alert" data-testid="add-import-error">{problem}</p>}
          {isOffline && <p className="sx-add-muted" data-testid="add-link-offline-note">You're offline. A file still works.</p>}
          <input
            ref={fileInput}
            type="file"
            accept=".syntax,.syntaxcourse,.json"
            hidden
            data-testid="add-file-input"
            onChange={event => {
              void chooseFile(event.target.files?.[0] ?? null)
              event.target.value = ''
            }}
          />
          <div className="sx-add-keys">
            <Key tone="quiet" size="small" width="full" data-testid="add-choose-file-btn" onClick={() => fileInput.current?.click()}>Choose a File</Key>
            <Key tone="quiet" size="small" width="full" data-testid="add-connect-ai" onClick={() => onNavigate(connectPath())}>Connect Your AI</Key>
          </div>
        </div>
      )}
    </Sheet>
  )
}
