import { useState } from 'react'
import { Key } from '../../ui/key'
import { RowList, Section } from '../../ui/page'
import { Sheet } from '../../ui/sheet'
import { DEMO_TEACHERS, type DemoClass } from '../../student/demoData'
import { editClassDetails, useStudentState } from '../../student/studentStore'
import { TeacherAvatar } from '../../student/TeacherAvatar'
import { schoolGrades } from './classFacts'
import { PickRow } from './PickRow'
import './school.css'
import './classSheets.css'

const TEACHERS = Object.values(DEMO_TEACHERS).filter(teacher => teacher.role === 'teacher')

/** The only place a class's teacher or grade changes. */
export function EditClassSheet({ cls, open, onClose, onSaved }: {
  cls: DemoClass
  open: boolean
  onClose: () => void
  onSaved?: (message: string) => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={`Edit ${cls.name}`} testId="edit-class-sheet">
      <EditClassForm cls={cls} onSaved={message => { onSaved?.(message); onClose() }} />
    </Sheet>
  )
}

function EditClassForm({ cls, onSaved }: { cls: DemoClass; onSaved: (message: string) => void }) {
  const saved = { teacherId: cls.teacherId, grade: cls.grade, ...useStudentState().classOverrides[cls.id] }
  const [teacherId, setTeacherId] = useState(saved.teacherId)
  const [grade, setGrade] = useState(saved.grade)

  return (
    <div className="sx-class-form">
      <Section title="Teacher" size="small">
        <RowList role="radiogroup" aria-label="Teacher">
          {TEACHERS.map(teacher => (
            <PickRow
              key={teacher.id}
              kind="radio"
              icon={<TeacherAvatar avatar={teacher.avatar} name="" size={32} />}
              title={teacher.name}
              checked={teacherId === teacher.id}
              testId={`edit-class-teacher-${teacher.id}`}
              onPick={() => setTeacherId(teacher.id)}
            />
          ))}
        </RowList>
      </Section>
      <Section title="Grade" size="small">
        <div className="sx-class-grades" role="radiogroup" aria-label="Grade">
          {schoolGrades(cls.schoolId).map(name => (
            <button
              key={name}
              type="button"
              role="radio"
              className="sx-class-grade-pick"
              aria-checked={grade === name}
              aria-label={name}
              data-testid={`edit-class-grade-${name.toLowerCase().replace(/\s+/g, '-')}`}
              onClick={() => setGrade(name)}
            >
              {name.replace(/^Grade\s+/i, '')}
            </button>
          ))}
        </div>
      </Section>
      <Key
        width="full"
        data-testid="edit-class-save"
        onClick={() => {
          editClassDetails(cls.id, { teacherId, grade })
          onSaved(`Saved ${cls.name}`)
        }}
      >
        Save
      </Key>
    </div>
  )
}
