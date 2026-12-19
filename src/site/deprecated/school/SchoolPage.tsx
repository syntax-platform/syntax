import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { useLocation } from 'wouter'
import { Key } from '../../ui/key'
import { Page, Row, RowList, Section } from '../../ui/page'
import { StateBlock } from '../../ui/state'
import { DEMO_SCHOOLS, getDemoSchool, pastClassesForSchool } from '../../student/demoData'
import { SchoolCrest } from '../../student/SchoolCrest'
import { getOrderedSchoolClasses, useStudentState } from '../../student/studentStore'
import { AddClassSheet } from './AddClassSheet'
import { ClassArt } from './ClassArt'
import { classMaker, classPath, schoolPath } from './classFacts'
import { lastClassId } from './lastClass'
import './school.css'

export interface SchoolPageProps {
  schoolId: string
  showSema?: boolean
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
}

/**
 * A school's tab goes straight into a class: the one you were last in, else the first. Only a school with
 * none of your classes in it has a page of its own, which helps you add one.
 */
export function SchoolPage({ schoolId, showSema = true, onNavigate, onNotice }: SchoolPageProps) {
  const [, setLocation] = useLocation()
  const student = useStudentState()
  const [addOpen, setAddOpen] = useState(false)
  const school = getDemoSchool(schoolId) ?? DEMO_SCHOOLS[0]!
  const classes = getOrderedSchoolClasses(student, school.id)
  const target = classes.find(cls => cls.id === lastClassId(school.id)) ?? classes[0]

  // Replace, so Back leaves the school instead of landing here and being sent on again.
  useEffect(() => {
    if (target) setLocation(classPath(target), { replace: true })
  }, [target, setLocation])

  if (target) return <div data-testid="page-school" data-school-id={school.id} data-opening={target.id} />

  const past = pastClassesForSchool(school.id)
  return (
    <div data-testid="page-school" data-school-id={school.id}>
      <Page
        title={school.name}
        lead={<span className="sx-class-facts"><SchoolCrest school={school} size={20} />{student.gradesBySchool[school.id]}</span>}
      >
        <StateBlock
          compact
          title="No Classes Yet"
          description="Add your classes from your school's list, or with the code your teacher gave you."
          testId="school-empty"
        />
        <div className="sx-school-empty-key">
          <Key width="words" data-testid="school-add-class" onClick={() => setAddOpen(true)}>
            <Plus strokeWidth={2} aria-hidden="true" />
            Add a Class
          </Key>
        </div>
        {past.length > 0 && (
          <Section title="Past Classes" testId="school-past">
            <RowList>
              {past.map(cls => (
                <Row
                  key={cls.id}
                  icon={<ClassArt cls={cls} className={`sx-class-thumb sx-lib-hue-${cls.colour}`} />}
                  title={cls.name}
                  meta={`${classMaker(cls)}, ${cls.pastTerm ?? 'Last Year'}`}
                  href={`#${classPath(cls)}`}
                  onPress={() => onNavigate(classPath(cls))}
                  testId={`past-class-${cls.id}`}
                />
              ))}
            </RowList>
          </Section>
        )}
      </Page>
      <AddClassSheet
        open={addOpen}
        initialSchoolId={school.id}
        showSema={showSema}
        onClose={() => setAddOpen(false)}
        onAdded={(addedSchoolId, count) => {
          if (addedSchoolId !== school.id) onNavigate(schoolPath(addedSchoolId))
          if (count > 0) onNotice?.(count === 1 ? 'Added 1 class' : `Added ${count} classes`)
        }}
      />
    </div>
  )
}
