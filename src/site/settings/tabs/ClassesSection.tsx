import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { logInfo } from '../../core/log'
import { AddClassSheet } from '../../deprecated/school/AddClassSheet'
import { EditClassSheet } from '../../deprecated/school/EditClassSheet'
import { ConfirmDialog } from '../../ui/dialog'
import { Key } from '../../ui/key'
import { MenuItem } from '../../ui/menu'
import { Row, RowList } from '../../ui/page'
import { Card as Section } from './Card'
import { StateBlock } from '../../ui/state'
import { getDemoTeacher, pastClassesForSchool, type DemoClass } from '../../student/demoData'
import { getJoinedSchools, getOrderedSchoolClasses, leaveClass, togglePinClass, useStudentState } from '../../student/studentStore'
import { TeacherAvatar } from '../../student/TeacherAvatar'
import { MoreMenu } from './RowControls'

const classPath = (cls: DemoClass) => `/school/${encodeURIComponent(cls.schoolId)}/class/${encodeURIComponent(cls.id)}`

/** Every class you are in, by school: open it, pin it, change its teacher or grade, or leave it. */
export function ClassesSection({
  onNavigate,
  onNotice,
  showSema,
}: {
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  showSema: boolean
}) {
  const student = useStudentState()
  const schools = getJoinedSchools(student)
  const past = schools.flatMap(school => pastClassesForSchool(school.id))
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<DemoClass | null>(null)
  const [leaving, setLeaving] = useState<DemoClass | null>(null)

  const addKey = (
    <Key size="small" width="words" data-testid="settings-add-class" onClick={() => setAdding(true)}>
      Add a Class
    </Key>
  )

  const pin = (cls: DemoClass, pinned: boolean) => {
    togglePinClass(cls.id)
    logInfo('settings', 'settings.class_pinned', 'Changed a class pin.', { classId: cls.id })
    onNotice?.(pinned ? `Unpinned ${cls.name}` : `Pinned ${cls.name} to the front`)
  }

  const classRow = (cls: DemoClass) => {
    const teacher = getDemoTeacher(cls.teacherId)
    const pinned = student.pinnedClassIds.includes(cls.id)
    return (
      <Row
        key={cls.id}
        icon={<TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={40} />}
        title={cls.name}
        meta={pinned ? `${teacher.name}, Pinned` : teacher.name}
        href={`#${classPath(cls)}`}
        onPress={() => onNavigate(classPath(cls))}
        testId={`settings-class-${cls.id}`}
        end={
          <MoreMenu label={`${cls.name} Options`} testId={`settings-class-more-${cls.id}`}>
            {close => (
              <>
                <MenuItem
                  testId="settings-class-pin"
                  onSelect={() => {
                    close()
                    pin(cls, pinned)
                  }}
                >
                  {pinned ? 'Unpin' : 'Pin to the Front'}
                </MenuItem>
                <MenuItem
                  testId="settings-class-edit"
                  onSelect={() => {
                    close()
                    setEditing(cls)
                  }}
                >
                  Change Teacher or Grade
                </MenuItem>
                <MenuItem
                  danger
                  testId="settings-class-leave"
                  onSelect={() => {
                    close()
                    setLeaving(cls)
                  }}
                >
                  Leave Class
                </MenuItem>
              </>
            )}
          </MoreMenu>
        }
      />
    )
  }

  return (
    <div className="sx-set-stack" data-testid="settings-classes">
      {schools.length === 0 ? (
        <StateBlock
          art="empty"
          title="No Classes Yet"
          description="Your teacher gives you a class code, or you can find your school by its name."
          primaryAction={{ label: 'Add a Class', onClick: () => setAdding(true), testId: 'settings-add-class' }}
        />
      ) : (
        schools.map((school, index) => {
          const classes = getOrderedSchoolClasses(student, school.id)
          return (
            <Section key={school.id} title={school.name} control={index === 0 ? addKey : undefined} testId={`settings-school-${school.id}`}>
              {classes.length > 0 ? (
                <RowList>{classes.map(classRow)}</RowList>
              ) : (
                <p className="sx-set-none">No classes here yet. Add a Class finds them.</p>
              )}
            </Section>
          )
        })
      )}

      {past.length > 0 && (
        <Section title="Past Classes" testId="settings-past-classes">
          <RowList>
            {past.map(cls => {
              const teacher = getDemoTeacher(cls.teacherId)
              return (
                <Row
                  key={cls.id}
                  icon={<TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={40} />}
                  title={cls.name}
                  meta={cls.noLongerUsed ? 'No Longer Used' : cls.pastTerm ?? 'Last Year'}
                  href={`#${classPath(cls)}`}
                  onPress={() => onNavigate(classPath(cls))}
                  end={<ChevronRight size={18} strokeWidth={2} aria-hidden="true" />}
                  testId={`settings-past-${cls.id}`}
                />
              )
            })}
          </RowList>
        </Section>
      )}

      <AddClassSheet
        open={adding}
        initialSchoolId={schools[0]?.id ?? null}
        showSema={showSema}
        onClose={() => setAdding(false)}
        onAdded={(_schoolId, count) => {
          if (count > 0) onNotice?.(count === 1 ? 'Added 1 class' : `Added ${count} classes`)
        }}
      />
      {editing && <EditClassSheet cls={editing} open={true} onClose={() => setEditing(null)} onSaved={onNotice} />}
      <ConfirmDialog
        open={leaving !== null}
        title={`Leave ${leaving?.name ?? 'This Class'}?`}
        body="It leaves your school tab. Your lesson progress stays."
        confirmLabel="Leave Class"
        confirmTone="danger"
        cancelLabel="Stay"
        testId="settings-leave-dialog"
        onCancel={() => setLeaving(null)}
        onConfirm={() => {
          if (!leaving) return
          leaveClass(leaving.id)
          logInfo('settings', 'settings.class_left', `Left ${leaving.name}.`, { classId: leaving.id })
          onNotice?.(`Left ${leaving.name}`)
          setLeaving(null)
        }}
      />
    </div>
  )
}
