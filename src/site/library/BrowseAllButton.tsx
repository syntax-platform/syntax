import { useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { Key } from '../ui/key'
import { LessonPicture } from '../pixelCards/LessonTile'
import { readCommunityLessons, type CommunityLesson } from '../community/community'

/** Where more lessons are: three real cards from Community that fan out under the pointer. */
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
              <LessonPicture lesson={course} />
            </span>
          ))}
        </span>
      )}
      Browse All
      <ChevronRight className="sx-browse-all-go" size={17} strokeWidth={2.2} aria-hidden="true" />
    </Key>
  )
}
