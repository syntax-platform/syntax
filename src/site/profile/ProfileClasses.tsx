import { useState } from 'react'
import { BadgeCheck, School, Users } from 'lucide-react'
import { Island, IslandHeader } from '../ui/island'
import { Key } from '../ui/key'
import { TeacherAvatar } from '../student/TeacherAvatar'
import { getDemoTeacher } from '../student/demoData'
import { getJoinedSchools, getOrderedSchoolClasses, useStudentState } from '../student/studentStore'
import { AddClassSheet } from '../deprecated/school/AddClassSheet'
import { logInfo } from '../core/log'
import { LearningMode } from './LearningMode'

/**
 * Profile's School tab (EXPERIENCE.md section 7b): how you learn, then your schools, each with its classes as 3D
 * buttons that open the class. Nobody without a school sees an empty list: one way to join.
 */
export function ProfileClasses({ onNavigate, showSema }: { onNavigate: (path: string) => void; showSema: boolean }) {
  const student = useStudentState()
  const schools = getJoinedSchools(student)
  const [joinOpen, setJoinOpen] = useState(false)

  return (
    <div className="sx-pt-stack" data-testid="profile-classes">
      <Island as="section" aria-labelledby="profile-learning-mode" data-testid="profile-learning-mode">
        <IslandHeader title="How You Learn" titleId="profile-learning-mode" />
        <LearningMode />
      </Island>
      {schools.length === 0 ? (
        <Island as="section" className="sx-pc-empty" aria-labelledby="profile-classes-empty">
          <IslandHeader title="No School Yet" titleId="profile-classes-empty" />
          <p className="sx-profile-subtitle">When your school uses Syntax, your classes show here.</p>
          <Key width="words" data-testid="profile-join-school" onClick={() => setJoinOpen(true)}>
            <School size={20} strokeWidth={2.25} aria-hidden="true" />
            Join Your School
          </Key>
        </Island>
      ) : (
        schools.map(school => {
          const classes = getOrderedSchoolClasses(student, school.id)
          return (
            <Island as="section" key={school.id} aria-labelledby={`profile-school-${school.id}`} data-testid={`profile-school-${school.id}`}>
              <IslandHeader title={school.name} titleId={`profile-school-${school.id}`} />
              <p className="sx-profile-subtitle">
                {student.gradesBySchool[school.id] ?? 'Your Grade'}, {school.town}
              </p>
              <ul className="sx-pc-list" role="list">
                {classes.map(cls => {
                  const teacher = getDemoTeacher(cls.teacherId)
                  return (
                    <li key={cls.id}>
                      <button
                        type="button"
                        className="sx-key-choice sx-pc-class"
                        data-hue={cls.colour}
                        data-testid={`profile-class-${cls.id}`}
                        onClick={() => {
                          logInfo('profile', 'profile.class_opened', `Opened ${cls.name} from Profile.`, { classId: cls.id })
                          onNavigate(`/school/${encodeURIComponent(school.id)}/class/${encodeURIComponent(cls.id)}`)
                        }}
                      >
                        <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={40} />
                        <span className="sx-pc-words">
                          <span className="sx-pc-name">
                            {cls.name}
                            {cls.standing === 'official' ? (
                              <BadgeCheck size={15} strokeWidth={2.4} aria-label="Official" />
                            ) : (
                              <Users size={15} strokeWidth={2.4} aria-label="Made by a student" />
                            )}
                          </span>
                          <span className="sx-pc-meta">{teacher.name}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </Island>
          )
        })
      )}
      <AddClassSheet
        open={joinOpen}
        initialSchoolId={null}
        showSema={showSema}
        onClose={() => setJoinOpen(false)}
        onAdded={() => setJoinOpen(false)}
      />
    </div>
  )
}
