// Course management screen inside Syntax Create: Hero Island, MenuPanel overflow, Lessons & Pages Island,
// and Publish / Unpublish / Rename / Remove dialogs.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ExternalLink, Globe, Lock, MoreHorizontal, Pencil, Play, Trash2 } from 'lucide-react'
import type { CourseDoc } from '@syntax-platform/course'
import { useAccount } from '../../account'
import { CourseCover } from '../../components/CourseCover'
import { notify } from '../../notice/notify'
import { Button, IconButton, TextInput } from '../../ui/action'
import { ConfirmDialog, Dialog } from '../../ui/dialog'
import { Island, IslandHeader } from '../../ui/island'
import { Key } from '../../ui/key'
import { LoadingBlock } from '../../ui/loading'
import { MenuItem, MenuPanel, MenuSeparator } from '../../ui/menu'
import { kindName, PageMiniPreview } from '../pagePreview'
import {
  coverOfMade,
  publishMadeCourse,
  renameMadeCourse,
  unpublishMadeCourse,
  type MadeCourse,
  type PublishOutcome,
} from './createClient'
import { formatChanged } from './spaceHelpers'

export function CourseDetailView({
  course,
  doc,
  startPublishOpen = false,
  onBack,
  onOpen,
  onEditWords,
  onUpdated,
  onRemove,
  onViewProfile,
}: {
  course: MadeCourse
  doc: CourseDoc | null
  startPublishOpen?: boolean
  onBack: () => void
  onOpen: () => void
  onEditWords: (startKey: string) => void
  onUpdated: (next: MadeCourse) => void
  onRemove: () => void
  onViewProfile: (path: string) => void
}) {
  const account = useAccount()
  const cover = coverOfMade(course)
  const profileName = account?.displayName || 'Your Profile'

  const [publishOpen, setPublishOpen] = useState(startPublishOpen)
  const [publishing, setPublishing] = useState(false)
  const [publishResult, setPublishResult] = useState<PublishOutcome | null>(null)
  const [unpublishOpen, setUnpublishOpen] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)
  const [renameValue, setRenameValue] = useState(course.name)
  const [renaming, setRenaming] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const moreMenuId = useId()

  useEffect(() => {
    if (startPublishOpen) {
      setPublishResult(null)
      setPublishOpen(true)
    }
  }, [startPublishOpen, course.id])

  const fresh = useChangedPages(course.id, doc)

  const pageTotal = useMemo(
    () => doc?.lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0) ?? 0,
    [doc],
  )

  async function confirmPublish() {
    setPublishing(true)
    const reply = await publishMadeCourse(course)
    setPublishing(false)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    setPublishResult(reply.value)
    onUpdated({
      ...course,
      listed: true,
      publishedVersion: reply.value.publishedVersion,
      maker: { id: account?.uid ?? 'me', name: reply.value.makerName, official: false },
    })
  }

  async function confirmUnpublish() {
    setUnpublishOpen(false)
    const reply = await unpublishMadeCourse(course)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    onUpdated(reply.value)
    notify(`"${course.name}" is now Only You.`, { tone: 'success', source: 'create' })
  }

  async function submitRename() {
    const clean = renameValue.trim()
    if (!clean) return
    setRenaming(true)
    const reply = await renameMadeCourse(course, clean)
    setRenaming(false)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    setRenameOpen(false)
    onUpdated(reply.value)
    notify(`Renamed to "${reply.value.name}".`, { tone: 'success', source: 'create' })
  }

  return (
    <div className="sx-space-course-detail" data-testid="space-course-detail">
      <div className="sx-space-detail-nav">
        <Button variant="quiet" className="sx-space-back-btn" onClick={onBack} data-testid="space-course-back">
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          Your Courses
        </Button>
      </div>

      <Island as="section" className="sx-space-course-hero">
        <div className="sx-space-course-top">
          <div className="sx-space-art-big">
            <CourseCover
              course={{
                id: course.id,
                name: course.name,
                completedLessons: 0,
                totalLessons: Math.max(course.lessons, 1),
                hasOpenedLesson: false,
                hue: cover.hue,
                art: cover.art,
              }}
              showBadgeSlot={false}
              showProgressLine={false}
            />
          </div>

          <div className="sx-space-course-words">
            <div className="sx-space-course-eyebrow">
              <span className="sx-space-who sx-space-who-pill" data-published={course.listed || undefined} data-testid="space-course-state">
                {course.listed ? <Globe size={14} strokeWidth={2} aria-hidden="true" /> : <Lock size={14} strokeWidth={2} aria-hidden="true" />}
                {course.listed ? 'Published' : 'Only You'}
              </span>
              <div className="sx-space-more-wrap">
                <IconButton
                  ref={moreRef}
                  aria-label="More options"
                  aria-haspopup="menu"
                  aria-expanded={moreOpen}
                  aria-controls={moreOpen ? moreMenuId : undefined}
                  data-testid="space-course-more"
                  onClick={() => setMoreOpen(open => !open)}
                >
                  <MoreHorizontal size={20} strokeWidth={2} aria-hidden="true" />
                </IconButton>
                <MenuPanel
                  open={moreOpen}
                  onClose={restoreFocus => {
                    setMoreOpen(false)
                    if (restoreFocus) requestAnimationFrame(() => moreRef.current?.focus())
                  }}
                  id={moreMenuId}
                  ariaLabel={`More options for ${course.name}`}
                  align="end"
                  anchorRef={moreRef}
                  testId="space-course-more-menu"
                >
                  <MenuItem
                    icon={<Pencil size={16} strokeWidth={2} />}
                    onSelect={() => {
                      setMoreOpen(false)
                      setRenameValue(course.name)
                      setRenameOpen(true)
                    }}
                    testId="space-course-rename"
                  >
                    Rename Course
                  </MenuItem>
                  {course.listed && (
                    <MenuItem
                      icon={<Lock size={16} strokeWidth={2} />}
                      onSelect={() => {
                        setMoreOpen(false)
                        setUnpublishOpen(true)
                      }}
                      testId="space-course-unpublish"
                    >
                      Unpublish
                    </MenuItem>
                  )}
                  <MenuSeparator />
                  <MenuItem
                    icon={<Trash2 size={16} strokeWidth={2} />}
                    danger
                    onSelect={() => {
                      setMoreOpen(false)
                      setRemoveOpen(true)
                    }}
                    testId="space-course-remove"
                  >
                    Remove Course
                  </MenuItem>
                </MenuPanel>
              </div>
            </div>

            <h1 className="sx-space-title">{course.name}</h1>
            {course.description && <p className="sx-space-course-desc">{course.description}</p>}
            <p className="sx-space-lead">
              {course.lessons} {course.lessons === 1 ? 'lesson' : 'lessons'}
              {pageTotal > 0 ? ` · ${pageTotal} ${pageTotal === 1 ? 'page' : 'pages'}` : ''}
              {course.aiName ? ` · With ${course.aiName}` : ''}
              {` · ${formatChanged(course.updatedAt)}`}
            </p>

            <div className="sx-space-actions">
              <Key size="small" width="words" onClick={onOpen} data-testid="space-course-open">
                <Play size={15} strokeWidth={2.2} aria-hidden="true" />
                Open
              </Key>
              {!course.listed ? (
                <Key
                  tone="quiet"
                  size="small"
                  width="words"
                  onClick={() => {
                    setPublishResult(null)
                    setPublishOpen(true)
                  }}
                  data-testid="space-course-publish"
                >
                  <Globe size={15} strokeWidth={2} aria-hidden="true" />
                  Publish
                </Key>
              ) : (
                <Key
                  tone="quiet"
                  size="small"
                  width="words"
                  onClick={() => onViewProfile('/profile')}
                  data-testid="space-course-view-profile"
                >
                  <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
                  View on Profile
                </Key>
              )}
              {doc && (
                <Button variant="outline" onClick={() => onEditWords('')} data-testid="space-course-edit">
                  <Pencil size={15} strokeWidth={2} aria-hidden="true" />
                  Edit Words
                </Button>
              )}
            </div>
          </div>
        </div>
      </Island>

      <Island as="section" className="sx-space-lessons-island">
        <IslandHeader
          title="Lessons and Pages"
          subtitle={doc && doc.lessons.length > 0 ? 'Select any page to edit its words directly.' : undefined}
        />
        {!doc ? (
          <LoadingBlock height={120} label="Loading course pages" />
        ) : doc.lessons.length === 0 ? (
          <p className="sx-space-lead">No lessons yet.</p>
        ) : (
          <div className="sx-space-lessons-wrap">
            {doc.lessons.map((lesson, lessonIndex) => (
              <section key={lesson.id} className="sx-space-lesson-group">
                <header className="sx-space-lesson-head">
                  <span className="sx-space-lessonnum">{lessonIndex + 1}</span>
                  <h3 className="sx-space-lesson-title">{lesson.name}</h3>
                  <span className="sx-space-card-meta">
                    {lesson.pages.length} {lesson.pages.length === 1 ? 'page' : 'pages'}
                  </span>
                </header>
                <ol className="sx-space-pages-grid">
                  {lesson.pages.map((page, pageIndex) => (
                    <li key={page.id}>
                      <button
                        type="button"
                        className="sx-space-page-preview"
                        data-fresh={fresh.has(page.id) || undefined}
                        onClick={() => onEditWords(`${lesson.id}/${page.id}`)}
                      >
                        <span className="sx-space-page-preview-top">
                          <span className="sx-space-page-num">Page {pageIndex + 1}</span>
                          <span className="sx-space-page-kind">{kindName(page.kind)}</span>
                        </span>
                        <PageMiniPreview page={page} />
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
      </Island>

      <Dialog
        open={publishOpen}
        title={publishResult ? 'Published' : `Publish "${course.name}"?`}
        onClose={() => setPublishOpen(false)}
        testId="space-publish-dialog"
      >
        {publishResult ? (
          <div className="sx-space-dialog-body">
            <p className="sx-space-dialog-text">
              <strong>{course.name}</strong> is now live on <strong>{publishResult.makerName}</strong>'s profile. Anyone on Syntax can open and learn from it.
            </p>
            <div className="sx-space-dialog-actions">
              <Button variant="outline" onClick={() => setPublishOpen(false)}>
                Done
              </Button>
              <Key size="small" width="words" onClick={() => onViewProfile(publishResult.profilePath)} data-testid="space-publish-view-profile">
                View on Profile
              </Key>
            </div>
          </div>
        ) : (
          <div className="sx-space-dialog-body">
            <p className="sx-space-dialog-text">
              This course will appear on <strong>{profileName}</strong>'s profile under your account name. Only you can publish or unpublish it.
            </p>
            <div className="sx-space-dialog-actions">
              <Button variant="outline" onClick={() => setPublishOpen(false)}>
                Cancel
              </Button>
              <Key size="small" width="words" disabled={publishing} onClick={() => void confirmPublish()} data-testid="space-publish-confirm">
                <Globe size={15} strokeWidth={2} aria-hidden="true" />
                {publishing ? 'Publishing...' : 'Publish'}
              </Key>
            </div>
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={unpublishOpen}
        title={`Unpublish "${course.name}"?`}
        body="It will be taken off your profile and become Only You again. Your course and its pages stay in Syntax Create."
        confirmLabel="Unpublish"
        onConfirm={() => void confirmUnpublish()}
        onCancel={() => setUnpublishOpen(false)}
        testId="space-unpublish-dialog"
      />

      <Dialog
        open={renameOpen}
        title="Rename Course"
        onClose={() => setRenameOpen(false)}
        testId="space-rename-dialog"
      >
        <form
          className="sx-space-dialog-body"
          onSubmit={event => {
            event.preventDefault()
            void submitRename()
          }}
        >
          <label className="sx-edit-group">
            <span className="sx-edit-label">Course Name</span>
            <TextInput
              type="text"
              value={renameValue}
              onChange={event => setRenameValue(event.target.value)}
              data-testid="space-rename-input"
              autoFocus
            />
          </label>
          <div className="sx-space-dialog-actions">
            <Button variant="outline" onClick={() => setRenameOpen(false)}>
              Cancel
            </Button>
            <Key type="submit" size="small" width="words" disabled={!renameValue.trim() || renaming} data-testid="space-rename-save">
              {renaming ? 'Saving...' : 'Save Name'}
            </Key>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={removeOpen}
        title={`Remove "${course.name}"?`}
        body="It leaves Your Courses. You can press Undo right after to put it back."
        confirmLabel="Remove"
        confirmTone="danger"
        onConfirm={() => {
          setRemoveOpen(false)
          onRemove()
        }}
        onCancel={() => setRemoveOpen(false)}
        testId="space-remove-dialog"
      />
    </div>
  )
}

/** How long a page the AI just changed keeps its soft highlight. */
const FRESH_MS = 2600

/**
 * The pages that just changed while this course was open, so the work itself is the sign the AI is at it: no spinner,
 * no banner. Opening a course, or another one, marks nothing.
 */
function useChangedPages(courseId: string, doc: CourseDoc | null): ReadonlySet<string> {
  const seen = useRef<{ courseId: string; pages: Map<string, string> } | null>(null)
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set())
  useEffect(() => {
    if (!doc) return
    const pages = new Map(doc.lessons.flatMap(lesson => lesson.pages.map(page => [page.id, JSON.stringify(page)] as const)))
    const before = seen.current
    seen.current = { courseId, pages }
    if (!before || before.courseId !== courseId) return
    const changed = [...pages].filter(([id, words]) => before.pages.get(id) !== words).map(([id]) => id)
    if (changed.length === 0) return
    setFresh(new Set(changed))
    const timer = window.setTimeout(() => setFresh(new Set()), FRESH_MS)
    return () => window.clearTimeout(timer)
  }, [courseId, doc])
  return fresh
}
