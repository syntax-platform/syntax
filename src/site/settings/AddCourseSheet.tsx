import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChevronRight } from 'lucide-react'
import { useAccount } from '../account'
import { CourseCover } from '../components/CourseCover'
import { logInfo, logWarn } from '../core/log'
import { syncCoursesWithServer } from '../courses/account'
import { readCourseFile } from '../courses/courseFile'
import { foundInFile, openCourseLink, type FoundCourse } from '../courses/courseLink'
import { readSavedCourses } from '../courses/saved'
import { AI_CHOICES } from '../create/ai'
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

const coursePath = (id: string) => `/course/${encodeURIComponent(id)}`

/** The one place to add a course: one an AI made, a link, a file, or Community (N91). */
export function AddCourseSheet({ open, isOffline, onClose, onNavigate, onNotice }: AddCourseSheetProps) {
  const account = useAccount()
  const fileInput = useRef<HTMLInputElement>(null)
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState<'link' | 'account' | null>(null)
  const [shown, setShown] = useState<Shown | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [arrived, setArrived] = useState<{ say: string; id?: string } | null>(null)

  // Each opening starts clean; while it leaves it keeps what it showed.
  useEffect(() => {
    if (!open) return
    setLink('')
    setBusy(null)
    setShown(null)
    setProblem(null)
    setArrived(null)
  }, [open])

  const clear = () => {
    setShown(null)
    setProblem(null)
    setArrived(null)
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

  const checkLink = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || !link.trim()) return
    clear()
    setBusy('link')
    const answer = await openCourseLink(link, account?.email)
    setBusy(null)
    if (answer.kind === 'problem') setProblem(answer.say)
    else if (answer.kind === 'have') setShown(answer)
    else setShown({ ...answer, from: 'link' })
  }

  const checkAccount = async () => {
    clear()
    setBusy('account')
    const before = new Set(readSavedCourses().map(record => record.id))
    const reached = await syncCoursesWithServer()
    const added = readSavedCourses().filter(record => !before.has(record.id))
    setBusy(null)
    logInfo('add', 'add.account_checked', 'Asked the account for new courses.', { reached, added: added.length })
    if (!reached) {
      setProblem('Syntax could not reach your account. Try again.')
      return
    }
    if (added.length) markHasHadCourse()
    setArrived(added.length === 1
      ? { say: `${added[0]!.name} is in your Library.`, id: added[0]!.id }
      : { say: added.length ? `${added.length} courses are in your Library.` : 'Nothing new yet. Your Library has all that is on this account.' })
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
          <button type="button" className="sx-add-text" data-testid="add-back" onClick={clear}>Add Something Else</button>
        </div>
      ) : (
        <div className="sx-add">
          <section className="sx-add-part" aria-labelledby="add-ai-title">
            <div className="sx-add-head">
              <h3 id="add-ai-title" className="sx-add-title">Made With an AI?</h3>
              <span className="sx-add-marks" aria-hidden="true">
                {AI_CHOICES.map(ai => <img key={ai.id} src={ai.mark} alt="" width={18} height={18} />)}
              </span>
            </div>
            <p className="sx-add-words">Nothing to add. A course Claude, ChatGPT or Gemini made in Syntax shows up in your Library by itself.</p>
            <p className="sx-add-muted">
              Not there? Your AI has to be connected to {account?.email ?? 'this account'}. Grok can't connect to Syntax yet.
            </p>
            <div className="sx-add-row">
              <Key tone="quiet" size="small" width="words" disabled={isOffline || busy !== null} data-testid="add-check-account" onClick={() => void checkAccount()}>
                {busy === 'account' ? 'Checking' : 'Check Now'}
              </Key>
              <button type="button" className="sx-add-text" data-testid="add-connect-ai" onClick={() => onNavigate(connectPath())}>Connect Your AI</button>
            </div>
            {arrived && (
              <p className="sx-add-words" role="status" data-testid="add-arrived">
                {arrived.say}{' '}
                {arrived.id && <button type="button" className="sx-add-text" onClick={() => onNavigate(coursePath(arrived.id!), { replace: true })}>Open It</button>}
              </p>
            )}
          </section>

          <section className="sx-add-part" aria-labelledby="add-link-title">
            <h3 id="add-link-title" className="sx-add-title">Have a Link or a File?</h3>
            <form className="sx-add-row" onSubmit={event => void checkLink(event)}>
              <input
                type="text"
                inputMode="url"
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                value={link}
                onChange={event => setLink(event.target.value)}
                placeholder="Paste a Course Link"
                aria-label="Course Link"
                className="sx-add-input"
                data-testid="add-link-input"
              />
              <Key type="submit" size="small" width="words" disabled={busy !== null || !link.trim()} data-testid="add-check-link-btn">
                {busy === 'link' ? 'Looking' : 'Find'}
              </Key>
            </form>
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
            <Key tone="quiet" size="small" width="full" data-testid="add-choose-file-btn" onClick={() => fileInput.current?.click()}>Choose a File</Key>
            {problem && <p className="sx-add-problem" role="alert" data-testid="add-import-error">{problem}</p>}
          </section>

          <a
            href="/community"
            className="sx-add-community"
            data-testid="add-browse-community"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate('/community')
            }}
          >
            Browse Community
            <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
          </a>
        </div>
      )}
    </Sheet>
  )
}
