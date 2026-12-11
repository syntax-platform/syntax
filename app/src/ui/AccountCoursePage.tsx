import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useAccount } from '../core/account'
import { CLOUD_SYNC_APPLIED_EVENT } from '../core/clerkSync'
import { readAccountCourse } from '../core/courseRecord.ts'

export interface AccountCoursePageProps {
  courseId: string
  onBackToLibrary: () => void
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/**
 * The opened course. Reads the same account record as the library.
 */
export function AccountCoursePage({ courseId, onBackToLibrary }: AccountCoursePageProps) {
  const account = useAccount()
  const [accountSyncTick, setAccountSyncTick] = useState(0)
  useEffect(() => {
    const refresh = () => setAccountSyncTick(tick => tick + 1)
    window.addEventListener(CLOUD_SYNC_APPLIED_EVENT, refresh)
    return () => window.removeEventListener(CLOUD_SYNC_APPLIED_EVENT, refresh)
  }, [])
  const accountId = account?.uid ?? ''
  const decodedId = safeDecode(courseId)
  const course = useMemo(
    () => (accountId ? readAccountCourse(accountId, decodedId) : null),
    [accountId, decodedId, accountSyncTick],
  )

  if (!course) {
    return (
      <main className="sx-workspace-page" aria-label="Course">
        <div className="sx-ext-page-bar">
          <button type="button" className="sx-btn-ghost sx-btn-sm" onClick={onBackToLibrary}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Library</span>
          </button>
        </div>
        <p role="status">This course is not on this account.</p>
      </main>
    )
  }

  const pieceLabel = course.pieces.length === 1 ? '1 piece' : `${course.pieces.length} pieces`

  return (
    <main className="sx-workspace-page" aria-label={course.title} data-account-course-open={course.id}>
      <div className="sx-ext-page-bar">
        <div className="sx-ext-page-meta">
          <button type="button" className="sx-btn-ghost sx-btn-sm" onClick={onBackToLibrary}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Library</span>
          </button>
          <span className="sx-ext-page-title">
            <strong>{course.title}</strong>
            <small>{course.visibility === 'private' ? `Private · ${pieceLabel}` : pieceLabel}</small>
          </span>
        </div>
      </div>
      <ol className="sx-account-course-pieces">
        {course.pieces.map(piece => (
          <li key={piece.id} className="sx-account-piece" data-account-piece-id={piece.id}>
            <p className="sx-account-piece-screen">{piece.screen}</p>
          </li>
        ))}
      </ol>
    </main>
  )
}
