import { SHELF_EIGHT } from '../courseCard/fixtures'
import { LibraryShelf } from '../courseCard/LibraryShelf'

export interface DevLibraryPageProps {
  onNavigate: (path: string) => void
}

export function DevLibraryPage({ onNavigate }: DevLibraryPageProps) {
  return (
    <div className="sx-dev-library" data-testid="page-dev-library">
      <LibraryShelf
        courses={SHELF_EIGHT}
        onNavigate={onNavigate}
        onOpen={course => onNavigate(`/course/${encodeURIComponent(course.id)}`)}
      />
    </div>
  )
}
