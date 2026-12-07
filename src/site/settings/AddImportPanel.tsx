import { useEffect, useId, useRef, useState } from 'react'
import { Wrench, X } from 'lucide-react'
import {
  isSafeSvgIcon,
  parsePackageFile,
  validatePackageManifest,
  type SyntaxPackageManifest,
} from '../../core/packages'
import { CourseCover } from '../components/CourseCover'
import { logWarn } from '../log'
import {
  buildCoverCourseForManifest,
  cleanExtensionName,
  formatExtensionAuthor,
  formatExtensionKindLabel,
} from './extensionsData'

export type AddImportMode = 'file' | 'link' | null

export interface AddImportPanelProps {
  mode: AddImportMode
  isOffline: boolean
  onClose: () => void
  onInstallManifest: (
    manifest: SyntaxPackageManifest,
    source: 'local-file' | 'community',
    startAfter: boolean,
  ) => { ok: true } | { ok: false; error: string }
}

export function AddImportPanel({
  mode,
  isOffline,
  onClose,
  onInstallManifest,
}: AddImportPanelProps) {
  const titleId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const linkInputRef = useRef<HTMLInputElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)

  const [linkUrl, setLinkUrl] = useState('')
  const [checking, setChecking] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [previewManifest, setPreviewManifest] = useState<SyntaxPackageManifest | null>(null)

  useEffect(() => {
    setErrorMessage(null)
    setPreviewManifest(null)
    setLinkUrl('')
    setChecking(false)
  }, [mode])

  useEffect(() => {
    if (!mode) return
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (mode === 'link') {
      linkInputRef.current?.focus()
    } else {
      closeBtnRef.current?.focus()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      if (prevFocus && prevFocus.isConnected) {
        prevFocus.focus()
      }
    }
  }, [mode, onClose])

  if (!mode) return null

  const handleFileChange = async (file: File | null) => {
    if (!file) return
    setErrorMessage(null)
    setPreviewManifest(null)
    const result = await parsePackageFile(file)
    if (!result.ok) {
      logWarn('add', 'add.file_invalid', 'Selected file is not a valid Syntax manifest.', {
        errors: result.errors,
      })
      setErrorMessage("This file isn't a Syntax course or tool. Choose another file.")
      return
    }
    setPreviewManifest(result.manifest)
  }

  const handleCheckLink = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isOffline) return
    const trimmed = linkUrl.trim()
    setErrorMessage(null)
    setPreviewManifest(null)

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
      const check = validatePackageManifest(parsed)
      if (!check.ok) {
        logWarn('add', 'add.link_invalid_manifest', 'Link JSON failed manifest validation.', {
          errors: check.errors,
        })
        setErrorMessage("Couldn't read a course or tool from that link. Check the link and try again.")
        return
      }
      setPreviewManifest(check.manifest)
    } catch (err) {
      logWarn('add', 'add.link_fetch_failed', 'Failed to fetch manifest from link.', {
        reason: err instanceof Error ? err.message : String(err),
      })
      setErrorMessage("Couldn't read a course or tool from that link. Check the link and try again.")
    } finally {
      setChecking(false)
    }
  }

  const handleConfirmAdd = (startAfter: boolean) => {
    if (!previewManifest) return
    const source = mode === 'file' ? 'local-file' : 'community'
    const res = onInstallManifest(previewManifest, source, startAfter)
    if (!res.ok) {
      setErrorMessage(res.error)
      return
    }
    onClose()
  }

  const previewIsCourse = previewManifest?.kind === 'course'
  const previewName = previewManifest ? cleanExtensionName(previewManifest) : ''
  const previewMeta = previewManifest
    ? `${formatExtensionKindLabel(previewManifest.kind)}, ${formatExtensionAuthor(previewManifest)}`
    : ''
  const previewSafeSvg =
    previewManifest && !previewIsCourse && isSafeSvgIcon(previewManifest.iconSvg)
      ? previewManifest.iconSvg
      : null

  return (
    <div
      className="sx-set-dialog-backdrop"
      data-testid={`add-panel-${mode}-backdrop`}
      onMouseDown={event => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        className="sx-set-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid={`add-panel-${mode}`}
      >
        <div className="sx-set-dialog-head">
          <h2 id={titleId} className="sx-set-dialog-title">
            {mode === 'file' ? 'Add from a file' : 'Add from a link'}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="sx-set-dialog-close sx-pressable"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {mode === 'file' ? (
          <>
            <p className="sx-set-dialog-body">
              Choose a Syntax course or tool file saved on this device.
            </p>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".syntaxcourse,.syntaxplugin,.syntaxembeddedplugin,.json"
                className="sx-import-file-input"
                data-testid="add-file-input"
                onChange={event => {
                  const file = event.target.files?.[0] ?? null
                  void handleFileChange(file)
                  event.target.value = ''
                }}
              />
              <button
                type="button"
                className="sx-btn-outline sx-pressable"
                data-testid="add-choose-file-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                Choose a file
              </button>
            </div>
          </>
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
              placeholder="https://example.org/course.syntaxcourse"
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
              <div>
                <button
                  type="submit"
                  className="sx-btn-outline sx-pressable"
                  disabled={checking || !linkUrl.trim()}
                  data-testid="add-check-link-btn"
                >
                  {checking ? 'Checking' : 'Check link'}
                </button>
              </div>
            )}
          </form>
        )}

        {errorMessage && (
          <p className="sx-import-error" role="alert" data-testid="add-import-error">
            {errorMessage}
          </p>
        )}

        {previewManifest && (
          <div className="sx-import-preview" data-testid="add-import-preview">
            <div className="sx-import-preview-head">
              <div className="sx-import-preview-thumb">
                {previewIsCourse ? (
                  <CourseCover
                    course={buildCoverCourseForManifest(previewManifest)}
                    showBadgeSlot={false}
                    showProgressLine={false}
                  />
                ) : (
                  <div className="sx-tool-icon-tile" aria-hidden="true">
                    {previewSafeSvg ? (
                      <span
                        className="sx-tool-icon-svg"
                        dangerouslySetInnerHTML={{ __html: previewSafeSvg }}
                      />
                    ) : (
                      <Wrench size={20} strokeWidth={1.8} />
                    )}
                  </div>
                )}
              </div>
              <div>
                <p className="sx-import-preview-name">{previewName}</p>
                <p className="sx-import-preview-meta">{previewMeta}</p>
              </div>
            </div>
            <p className="sx-import-preview-desc">{previewManifest.tagline}</p>

            <div className="sx-set-dialog-actions">
              {previewIsCourse ? (
                <>
                  <button
                    type="button"
                    className="sx-btn-outline sx-pressable"
                    data-testid="add-import-add-only"
                    onClick={() => handleConfirmAdd(false)}
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    className="sx-site-btn-primary sx-pressable"
                    data-testid="add-import-add-start"
                    onClick={() => handleConfirmAdd(true)}
                  >
                    Add and start
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="sx-site-btn-primary sx-pressable"
                  data-testid="add-import-add-only"
                  onClick={() => handleConfirmAdd(false)}
                >
                  Add
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
