import { Check } from 'lucide-react'
import type { CourseCoverCourse } from '../components/CourseCover'
import { Key } from '../ui/key'
import { Row } from '../ui/page'
import { getDemoTeacher } from '../student/demoData'
import { missingFrom, type Bundle } from './bundles'
import { DetailSheet } from './DetailSheet'

/** A bundle wears its first lesson's picture in its own colour. */
export function bundleCover(bundle: Bundle): CourseCoverCourse {
  return {
    id: bundle.courseIds[0] ?? bundle.id,
    name: bundle.name,
    completedLessons: 0,
    totalLessons: 0,
    hasOpenedLesson: false,
    hue: bundle.colour,
    art: 'letter',
  }
}

export function BundleSheet({
  bundle,
  open,
  inLibrary,
  nameOf,
  onClose,
  onAdd,
  onSee,
}: {
  bundle: Bundle
  open: boolean
  inLibrary: ReadonlySet<string>
  nameOf: (courseId: string) => string
  onClose: () => void
  onAdd: (bundle: Bundle) => void
  onSee: (bundle: Bundle) => void
}) {
  const missing = missingFrom(bundle, inLibrary).length
  const total = bundle.courseIds.length
  return (
    <DetailSheet
      open={open}
      onClose={onClose}
      name={bundle.name}
      cover={bundleCover(bundle)}
      maker={`By ${getDemoTeacher(bundle.makerId).name}${bundle.standing === 'ai' ? ', Made With AI' : ''}`}
      official={bundle.standing === 'official'}
      about={bundle.description}
      testId="library-bundle-sheet"
      inside={bundle.courseIds.map((id, index) => (
        <Row
          key={id}
          icon={<span className="sx-detail-number">{index + 1}</span>}
          title={nameOf(id)}
          end={inLibrary.has(id) ? <Check size={16} strokeWidth={2.4} role="img" aria-label="In your Library" /> : undefined}
        />
      ))}
      actions={
        missing > 0 ? (
          <Key size="small" width="full" data-testid="library-bundle-add" onClick={() => onAdd(bundle)}>
            {missing === total ? `Add ${total} Lessons` : `Add ${missing} More`}
          </Key>
        ) : (
          <Key size="small" width="full" data-testid="library-bundle-see" onClick={() => onSee(bundle)}>
            See in Your Library
          </Key>
        )
      }
    />
  )
}
