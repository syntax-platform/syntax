import { useEffect, useState } from 'react'
import { Sheet } from '../ui/sheet'
import { Key } from '../ui/key'
import { DEMO_TEACHERS, getDemoSchool, type DemoClass } from '../v3/demoData'
import { TeacherAvatar } from '../v3/TeacherAvatar'
import { editClassDetails } from '../v3/studentStore'

const TEACHER_OPTIONS = [
  DEMO_TEACHERS['teacher-a']!,
  DEMO_TEACHERS['teacher-b']!,
  DEMO_TEACHERS['teacher-c']!,
] as const

/**
 * Edit This Class sheet (EXPERIENCE.md sections 5.2, 5.3, 9.2):
 * changing a class (another teacher, another grade) happens only here.
 */
export function EditClassSheet({
  cls,
  open,
  onClose,
  onSaved,
}: {
  cls: DemoClass | null
  open: boolean
  onClose: () => void
  onSaved?: (msg: string) => void
}) {
  const school = cls ? getDemoSchool(cls.schoolId) : null
  const [teacherId, setTeacherId] = useState(cls?.teacherId ?? 'teacher-a')
  const [grade, setGrade] = useState(cls?.grade ?? 'Grade 10')

  useEffect(() => {
    if (!cls) return
    setTeacherId(cls.teacherId)
    setGrade(cls.grade)
  }, [cls])

  if (!cls) return null

  const grades = school?.grades ?? ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12']

  const save = () => {
    editClassDetails(cls.id, { teacherId, grade })
    onSaved?.(`Updated ${cls.name}`)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title="Edit This Class" description={cls.name} testId="edit-class-sheet">
      <div className="sx-edit-cls-body">
        <div className="sx-edit-cls-group">
          <p className="sx-edit-cls-label">Teacher</p>
          <div className="sx-edit-cls-choices">
            {TEACHER_OPTIONS.map(t => (
              <button
                key={t.id}
                type="button"
                className="sx-key-choice sx-edit-cls-teacher"
                aria-pressed={teacherId === t.id}
                data-testid={`edit-class-teacher-${t.id}`}
                onClick={() => setTeacherId(t.id)}
              >
                <TeacherAvatar avatar={t.avatar} name={t.name} size={26} />
                <span>{t.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="sx-edit-cls-group">
          <p className="sx-edit-cls-label">Grade</p>
          <div className="sx-edit-cls-grades">
            {grades.map(g => (
              <button
                key={g}
                type="button"
                className="sx-key-choice"
                aria-pressed={grade === g}
                data-testid={`edit-class-grade-${g.toLowerCase().replace(/\s+/g, '-')}`}
                onClick={() => setGrade(g)}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="sx-edit-cls-actions">
          <Key width="full" data-testid="edit-class-save" onClick={save}>
            Save Changes
          </Key>
        </div>
      </div>
    </Sheet>
  )
}
