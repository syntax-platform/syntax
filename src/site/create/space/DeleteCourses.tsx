import { countOf } from '../../courseRow/SelectBar'
import { ConfirmDialog } from '../../ui/dialog'
import type { MadeCourse } from './createClient'

/** Asked before a course you made is deleted, which is more than taking it out of your Library. */
export function DeleteCourses({ courses, open, onCancel, onDelete }: { courses: readonly MadeCourse[]; open: boolean; onCancel: () => void; onDelete: () => void }) {
  const one = courses.length === 1
  const published = courses.some(course => course.listed)
  return (
    <ConfirmDialog
      open={open}
      title={one ? `Delete ${courses[0]!.name}?` : `Delete ${countOf(courses.length)}?`}
      body={`${one ? 'It leaves' : 'They leave'} Create${published ? ', your Library and your profile' : ' and your Library'}. To only take ${one ? 'it' : 'them'} out of your Library, use Remove there.`}
      confirmLabel="Delete"
      confirmTone="danger"
      onConfirm={onDelete}
      onCancel={onCancel}
      testId="space-remove-dialog"
    />
  )
}
