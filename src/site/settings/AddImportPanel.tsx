import { useEffect, useRef, useState } from 'react'
import { FileUp, Link2, Wrench } from 'lucide-react'
import {
  parseExtensionFile,
  validateExtensionPayload,
  type ParsedExtensionDraft,
} from '../courses'
import { CourseCover } from '../components/CourseCover'
import { logWarn } from '../core/log'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import {
  buildCoverCourseForExtension,
  formatExtensionAuthor,
  formatExtensionKindLabel,
} from './extensionsData'

export type AddImportMode = 'file' | 'link' | null

export interface AddImportPanelProps {
  mode: AddImportMode
  isOffline: boolean
  onClose: () => void
  onInstallDraft: (
    draft: ParsedExtensionDraft,
    source: 'file' | 'link',
    startAfter: boolean,
  ) => { ok: true } | { ok: false; error: string }
}

export function AddImportPanel({
  mode,
  isOffline,
  onClose,
  onInstallDraft,
}: AddImportPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const linkInputRef = useRef<HTMLInputElement>(null)
  const lastModeRef = useRef<'file' | 'link'>('file')
  if (mode) {
    lastModeRef.current = mode
  }

  const [linkUrl, setLinkUrl] = useState('')
  const [checking, setChecking] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [previewDraft, setPreviewDraft] = useState<ParsedExtensionDraft | null>(null)

  useEffect(() => {
    setErrorMessage(null)
    setPreviewDraft(null)
    setLinkUrl('')
    setChecking(false)
    setDragging(false)
  }, [mode])

  const activeMode = mode ?? lastModeRef.current

  const handleFileChange = async (file: File | null) => {
    if (!file) return
    setErrorMessage(null)
    setPreviewDraft(null)
    const result = await parseExtensionFile(file)
    if (!result.ok) {
      logWarn('add', 'add.file_invalid', 'Selected file is not a valid Syntax course or tool.', {
        errors: result.errors,
      })
      setErrorMessage("This file isn't a Syntax course or tool. Choose another file.")
      return
    }
    setPreviewDraft(result.draft)
  }

  const handleCheckLink = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isOffline) return
    const trimmed = linkUrl.trim()
    setErrorMessage(null)
    setPreviewDraft(null)

    if (!/^https:\/\/[^\s]+$/i.test(trimmed)) {
      logWarn('add', 'add.link_invalid_url', 'Entered link does not start with https://.')
      setErrorMessage("Couldn't read a course or tool from that link. Check the link and try again.")
      return
    }

    setChecking(true)
    try {
      const response = await fetch(trimmed, { cache: 'no-cache' })
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      const parsed = (await response.json()) as unknown
      const check = validateExtensionPayload(parsed)
      if (!check.ok) {
        logWarn('add', 'add.link_invalid_manifest', 'Link JSON failed extension validation.', {
          errors: check.errors,
        })
        setErrorMessage("Couldn't read a course or tool from that link. Check the link and try again.")
        return
      }
      setPreviewDraft(check.draft)
    } catch (err) {
      logWarn('add', 'add.link_fetch_failed', 'Failed to fetch extension from link.', {
        reason: err instanceof Error ? err.message : String(err),
      })
      setErrorMessage("Couldn't read a course or tool from that link. Check the link and try again.")
    } finally {
      setChecking(false)
    }
  }

  const handleConfirmAdd = (startAfter: boolean) => {
    if (!previewDraft) return
    const source = activeMode === 'file' ? 'file' : 'link'
    const res = onInstallDraft(previewDraft, source, startAfter)
    if (!res.ok) {
      setErrorMessage(res.error)
      return
    }
    onClose()
  }

  const previewIsCourse = previewDraft?.kind === 'course'
  const previewName = previewDraft?.name ?? ''
  const previewMeta = previewDraft
    ? `${formatExtensionKindLabel(previewDraft.kind)}, ${formatExtensionAuthor(previewDraft.author)}`
    : ''

  return (
    <Sheet
      open={Boolean(mode)}
      onClose={onClose}
      title={activeMode === 'file' ? 'Add from a File' : 'Add from a Link'}
      description={
        activeMode === 'file'
          ? 'Choose a Syntax course or tool file saved on this device.'
          : 'Paste a link to a Syntax course or tool.'
      }
      testId={mode ? `add-panel-${mode}` : undefined}
      backdropTestId={mode ? `add-panel-${mode}-backdrop` : undefined}
    >
      {activeMode === 'file' ? (
        <div
          className={`sx-import-dropzone${dragging ? ' is-dragging' : ''}`}
          onDragOver={event => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={event => {
            event.preventDefault()
            setDragging(false)
            const dropped = event.dataTransfer.files?.[0] ?? null
            void handleFileChange(dropped)
          }}
        >
          <span className="sx-import-drop-icon" aria-hidden="true">
            <FileUp size={22} strokeWidth={2} />
          </span>
          <p className="sx-set-dialog-body">
            Choose a Syntax course or tool file saved on this device.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".syntax,.syntaxcourse,.json"
            className="sx-import-file-input"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="add-file-input"
            onChange={event => {
              const file = event.target.files?.[0] ?? null
              void handleFileChange(file)
              event.target.value = ''
            }}
          />
          <Key
            tone="ink"
            size="small"
            width="words"
            data-testid="add-choose-file-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <FileUp size={16} strokeWidth={2} aria-hidden="true" />
            Choose a File
          </Key>
        </div>
      ) : (
        <form className="sx-import-link-form" onSubmit={event => void handleCheckLink(event)}>
          <p className="sx-set-dialog-body">
            Paste a link to a Syntax course or tool.
          </p>
          <input
            ref={linkInputRef}
            type="url"
            value={linkUrl}
            onChange={event => setLinkUrl(event.target.value)}
            placeholder="https://example.org/course.syntax"
            aria-label="Course or tool link"
            className="sx-import-input"
            disabled={isOffline || checking}
            data-testid="add-link-input"
          />
          {isOffline ? (
            <p className="sx-set-row-help" data-testid="add-link-offline-note">
              Needs a connection
            </p>
          ) : (
            <div className="sx-import-link-actions">
              <Key
                type="submit"
                tone="ink"
                size="small"
                width="words"
                disabled={checking || !linkUrl.trim()}
                data-testid="add-check-link-btn"
              >
                <Link2 size={16} strokeWidth={2} aria-hidden="true" />
                {checking ? 'Checking' : 'Check Link'}
              </Key>
            </div>
          )}
        </form>
      )}

      {errorMessage && (
        <p className="sx-import-error" role="alert" data-testid="add-import-error">
          {errorMessage}
        </p>
      )}

      {previewDraft && (
        <div className="sx-import-preview" data-testid="add-import-preview">
          <div className="sx-import-preview-head">
            <div className="sx-import-preview-thumb">
              {previewIsCourse ? (
                <CourseCover
                  course={buildCoverCourseForExtension({
                    id: previewDraft.id,
                    name: previewDraft.name,
                    cover: previewDraft.cover,
                  })}
                  showBadgeSlot={false}
                  showProgressLine={false}
                />
              ) : (
                <div className="sx-tool-icon-tile" aria-hidden="true">
                  <Wrench size={20} strokeWidth={1.8} />
                </div>
              )}
            </div>
            <div>
              <p className="sx-import-preview-name">{previewName}</p>
              <p className="sx-import-preview-meta">{previewMeta}</p>
            </div>
          </div>
          <p className="sx-import-preview-desc">{previewDraft.quietLine}</p>

          <div className="sx-set-dialog-actions">
            {previewIsCourse ? (
              <>
                <Key
                  tone="quiet"
                  size="small"
                  width="words"
                  data-testid="add-import-add-only"
                  onClick={() => handleConfirmAdd(false)}
                >
                  Add
                </Key>
                <Key
                  tone="ink"
                  size="small"
                  width="words"
                  data-testid="add-import-add-start"
                  onClick={() => handleConfirmAdd(true)}
                >
                  Add and Start
                </Key>
              </>
            ) : (
              <Key
                tone="ink"
                size="small"
                width="words"
                data-testid="add-import-add-only"
                onClick={() => handleConfirmAdd(false)}
              >
                Add
              </Key>
            )}
          </div>
        </div>
      )}
    </Sheet>
  )
}
