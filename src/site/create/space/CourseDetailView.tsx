// Course management screen inside Syntax Create: Hero Island, MenuPanel overflow, Lessons & Pages Island,
// and Publish / Unpublish / Rename / Remove dialogs.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Clock, ExternalLink, Globe, ListOrdered, Lock, MoreHorizontal, Pencil, Play, Trash2 } from 'lucide-react'
import { lessonOrder, type CourseDoc, type LessonOrder } from '@syntax-platform/course'
import { useAccount } from '../../account'
import { CourseCover } from '../../components/CourseCover'
import { notify } from '../../notice/notify'
import { Button, IconButton, TextInput } from '../../ui/action'
import { ConfirmDialog } from '../../ui/dialog'
import { Sheet } from '../../ui/sheet'
import { Island } from '../../ui/island'
import { Key } from '../../ui/key'
import { Arrive } from '../../ui/loading'
import { MenuItem, MenuPanel, MenuSeparator } from '../../ui/menu'
import {
  coverOfMade,
  publishMadeCourse,
  renameMadeCourse,
  setMadeCourseOrder,
  unpublishMadeCourse,
  type MadeCourse,
  type PublishOutcome,
} from './createClient'
import { CourseCanvas } from './CourseCanvas'
import { courseStatusOf, formatChanged } from './spaceHelpers'

/** The choices for how a course's lessons open, each with what it means for the learner. */
const ORDER_CHOICES: readonly { value: LessonOrder; label: string; says: string }[] = [
  { value: 'in-order', label: 'In Order', says: 'Each lesson opens when the one before it is done.' },
  { value: 'open', label: 'All Open, One Path', says: 'Every lesson is open. The course still reads in order, and learners may skip ahead.' },
  { value: 'standalone', label: 'All Open, Each on Its Own', says: 'Every lesson is open and complete in itself, like drills or versions to compare.' },
]

/** A course's lessons and the one being played, before its words are here. */
const COURSE_SHAPE = <i className="sx-shape sx-space-shape-play" />

export function CourseDetailView({
  course,
  doc,
  problem = null,
  onTryAgain,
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
  /** Why its words could not be read. */
  problem?: string | null
  onTryAgain?: () => void
  startPublishOpen?: boolean
  /** Left out when the top bar's Back already leads to Your Courses. */
  onBack?: () => void
  onOpen: () => void
  onEditWords: () => void
  onUpdated: (next: MadeCourse) => void
  onRemove: () => void
  onViewProfile: (path: string) => void
}) {
  const account = useAccount()
  const cover = coverOfMade(course)
  const status = courseStatusOf(course)
  const profileName = account?.displayName || 'Your Profile'

  const [publishOpen, setPublishOpen] = useState(startPublishOpen)
  const [publishing, setPublishing] = useState(false)
  const [publishResult, setPublishResult] = useState<PublishOutcome | null>(null)
  const [unpublishOpen, setUnpublishOpen] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)
  const [renameValue, setRenameValue] = useState(course.name)
  const [renaming, setRenaming] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [orderOpen, setOrderOpen] = useState(false)
  const [ordering, setOrdering] = useState(false)
  const order = lessonOrder(doc ?? {})
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const moreMenuId = useId()

  useEffect(() => {
    if (startPublishOpen) {
      setPublishResult(null)
      setPublishOpen(true)
    }
  }, [startPublishOpen, course.id])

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

  async function chooseOrder(next: LessonOrder) {
    if (next === order) return setOrderOpen(false)
    setOrdering(true)
    const reply = await setMadeCourseOrder(course, next)
    setOrdering(false)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    setOrderOpen(false)
    onUpdated(reply.value)
    notify(`Lessons now open: ${ORDER_CHOICES.find(choice => choice.value === next)!.label}.`, { tone: 'success', source: 'create' })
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
      {onBack && (
        <div className="sx-space-detail-nav">
          <Button variant="quiet" className="sx-space-back-btn" onClick={onBack} data-testid="space-course-back">
            <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
            Your Courses
          </Button>
        </div>
      )}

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
              showProgressLine={false}
            />
          </div>

          <div className="sx-space-course-words">
            <div className="sx-space-course-eyebrow">
              <span
                className="sx-space-who sx-space-who-pill"
                data-status={status.kind}
                data-published={status.kind === 'published' || undefined}
                data-testid="space-course-state"
              >
                {status.kind === 'published' ? (
                  <Globe size={14} strokeWidth={2} aria-hidden="true" />
                ) : status.kind === 'changed' ? (
                  <Clock size={14} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Lock size={14} strokeWidth={2} aria-hidden="true" />
                )}
                {status.label}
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
                    if (restoreFocus) {
                      requestAnimationFrame(() => {
                        const at = document.activeElement
                        if (!at || at === document.body || at === moreRef.current || at.closest?.('[role="menu"]')) {
                          moreRef.current?.focus()
                        }
                      })
                    }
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
                  {doc && (
                    <MenuItem
                      icon={<ListOrdered size={16} strokeWidth={2} />}
                      onSelect={() => {
                        setMoreOpen(false)
                        setOrderOpen(true)
                      }}
                      testId="space-course-order"
                    >
                      How Lessons Open
                    </MenuItem>
                  )}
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
              {!course.listed || status.kind === 'changed' ? (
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
                  {status.kind === 'changed' ? 'Publish Changes' : 'Publish'}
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
                <Key tone="quiet" size="small" width="words" onClick={onEditWords} data-testid="space-course-edit">
                  <Pencil size={15} strokeWidth={2} aria-hidden="true" />
                  Edit
                </Key>
              )}
            </div>
          </div>
        </div>
      </Island>

      <Arrive state={doc ? 'here' : problem ? 'failed' : 'coming'} label="Loading the Course" shape={COURSE_SHAPE} problem={{ title: 'This Course Could Not Be Loaded', description: problem ?? undefined }} onTryAgain={onTryAgain}>
        {() => <CourseCanvas courseId={course.id} version={course.version} doc={doc!} onOpen={onOpen} />}
      </Arrive>

      <Sheet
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
      </Sheet>

      <ConfirmDialog
        open={unpublishOpen}
        title={`Unpublish "${course.name}"?`}
        body="It will be taken off your profile and become Only You again. Your course and its pages stay in Syntax Create."
        confirmLabel="Unpublish"
        onConfirm={() => void confirmUnpublish()}
        onCancel={() => setUnpublishOpen(false)}
        testId="space-unpublish-dialog"
      />

      <Sheet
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
      </Sheet>

      <Sheet open={orderOpen} title="How Lessons Open" onClose={() => setOrderOpen(false)} testId="space-order-dialog">
        <div className="sx-space-dialog-body">
          <p className="sx-space-dialog-text">This changes what learners can open, and how Syntax helps an AI write the lessons.</p>
          <div className="sx-space-order-choices" role="radiogroup" aria-label="How lessons open">
            {ORDER_CHOICES.map(choice => (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={choice.value === order}
                className="sx-space-order-choice"
                disabled={ordering}
                onClick={() => void chooseOrder(choice.value)}
                data-testid={`space-order-${choice.value}`}
              >
                <span className="sx-space-order-label">{choice.label}</span>
                <span className="sx-space-order-says">{choice.says}</span>
              </button>
            ))}
          </div>
        </div>
      </Sheet>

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
