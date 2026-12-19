import { useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { CourseCover } from '../components/CourseCover'
import { Key } from '../ui/key'
import { readCommunityLessons, type CommunityLesson } from '../community/community'

/** Where more lessons are: three real covers from Community, held like cards, that fan out under the pointer. */
export function BrowseAllButton({ inLibrary, onPress }: { inLibrary: ReadonlySet<string>; onPress: () => void }) {
  const peek = useMemo(() => {
    let all: CommunityLesson[] = []
    try {
      all = readCommunityLessons()
    } catch {
      // Community says so itself when it cannot be read. The button still leads there, without its covers.
    }
    // What the learner does not have yet comes first: that is what is there to find.
    return all.sort((a, b) => Number(inLibrary.has(a.course.id)) - Number(inLibrary.has(b.course.id))).slice(0, 3)
  }, [inLibrary])
  return (
    <Key size="small" width="words" tone="quiet" className="sx-browse-all" data-testid="library-browse-all" onClick={onPress}>
      {peek.length > 0 && (
        <span className="sx-browse-all-fan" aria-hidden="true">
          {peek.map(({ course }) => (
            <span key={course.id} className="sx-browse-all-card">
              <CourseCover course={course} showBadgeSlot={false} showProgressLine={false} />
            </span>
          ))}
        </span>
      )}
      Browse All
      <ChevronRight className="sx-browse-all-go" size={17} strokeWidth={2.2} aria-hidden="true" />
    </Key>
  )
}
