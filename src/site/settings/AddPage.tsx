import { useCallback, useState } from 'react'
import { FileUp, Link2 } from 'lucide-react'
import { installSiteExtension } from '../courses'
import { courseIdToAdd } from '../courses/courseIds'
import type { ParsedExtensionDraft } from '../courses/extensionFile'
import { logInfo, logWarn } from '../core/log'
import { Key } from '../ui/key'
import { markHasHadCourse } from '../welcome/hadCourse'
import { AddImportPanel, type AddImportMode } from './AddImportPanel'
import './settings.css'

export interface AddPageProps {
  isOffline: boolean
  onNavigate: (path: string) => void
  onNotice?: (message: string, action?: { label: string; onPress: () => void }) => void
}

/** Add a Course: from a file or from a link. Courses to choose from are on Community (N91). */
export function AddPage({ isOffline, onNavigate, onNotice }: AddPageProps) {
  const [importMode, setImportMode] = useState<AddImportMode>(null)

  const handleInstallDraft = useCallback(
    (
      draft: ParsedExtensionDraft,
      source: 'file' | 'link',
      startAfter: boolean,
    ): { ok: true } | { ok: false; error: string } => {
      const result = installSiteExtension({
        ...draft,
        id: courseIdToAdd(draft.doc),
        source,
        isSample: false,
      })
      if (!result.ok) {
        logWarn('add', 'add.install_failed', `Could not add ${draft.name}.`, { id: draft.id, error: result.error })
        return { ok: false, error: "Couldn't add that course on this device. Check that it is a valid Syntax file." }
      }

      markHasHadCourse()
      const { id, lessons } = result.record
      logInfo('add', 'add.item_added', `Added ${draft.name}.`, { id, kind: 'course', source })
      const firstLessonId = lessons?.[0]?.id ?? draft.lessons[0]?.id ?? 'lesson-1'
      const firstLessonPath = `/course/${encodeURIComponent(id)}/lesson/${encodeURIComponent(firstLessonId)}`
      if (startAfter) {
        onNotice?.(`${draft.name} added`)
        onNavigate(firstLessonPath)
      } else {
        onNotice?.(`${draft.name} added`, { label: 'Start', onPress: () => onNavigate(firstLessonPath) })
        onNavigate(`/library?added=${encodeURIComponent(id)}`)
      }
      return { ok: true }
    },
    [onNotice, onNavigate],
  )

  return (
    <section className="sx-set-page" data-testid="page-add">
      <header className="sx-set-title-row">
        <h1 className="sx-set-title">Add a Course</h1>
        <div className="sx-set-title-actions">
          <Key size="small" width="words" tone="quiet" data-testid="add-from-file-trigger" onClick={() => setImportMode('file')}>
            <FileUp size={15} strokeWidth={2} aria-hidden="true" />
            <span>From a File</span>
          </Key>
          <Key size="small" width="words" tone="quiet" data-testid="add-from-link-trigger" onClick={() => setImportMode('link')}>
            <Link2 size={15} strokeWidth={2} aria-hidden="true" />
            <span>From a Link</span>
          </Key>
        </div>
      </header>

      <p className="sx-add-community-line" data-testid="add-community-line">
        Looking for courses?{' '}
        <a
          href="/community"
          data-testid="add-browse-community"
          onClick={event => {
            event.preventDefault()
            onNavigate('/community')
          }}
        >
          Browse Community
        </a>
      </p>

      <AddImportPanel
        mode={importMode}
        isOffline={isOffline}
        onClose={() => setImportMode(null)}
        onInstallDraft={handleInstallDraft}
      />
    </section>
  )
}
