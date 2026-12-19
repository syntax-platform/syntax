import { useEffect, useMemo, useState } from 'react'
import { useSearch } from 'wouter'
import { useSiteCourses } from '../../courses'
import { logInfo, logWarn } from '../../core/log'
import { CapsuleControl } from '../../components/capsule/CapsuleControl'
import { Button } from '../../ui/action'
import { FilterMenu } from '../../ui/menu/FilterMenu'
import { Page, Row, RowList } from '../../ui/page'
import { StateBlock } from '../../ui/state'
import { getDemoClass, getDemoSchool, type DemoClass, type DemoSchool } from '../../student/demoData'
import { acknowledgeClassUpdate, classHasPendingUpdate, getOrderedSchoolClasses, useStudentState } from '../../student/studentStore'
import { AccoladesButton } from '../../accolades/AccoladesButton'
import { AccoladesSheet } from '../../accolades/AccoladesSheet'
import { AddClassSheet } from './AddClassSheet'
import { classMaker, schoolPath } from './classFacts'
import { ClassMenu } from './ClassMenu'
import { ClassSwitcher } from './ClassSwitcher'
import { classworkOf, type WorkOrder } from './classWork'
import { ClassworkView } from './ClassworkView'
import { DueSoon } from './DueSoon'
import { rememberClass } from './lastClass'
import { OfficialMark } from './OfficialMark'
import { Stream } from './Stream'
import './school.css'
import './classPage.css'

type ClassTab = 'stream' | 'classwork'

const TABS: ReadonlyArray<{ value: ClassTab; label: string }> = [
  { value: 'stream', label: 'Stream' },
  { value: 'classwork', label: 'Classwork' },
]

const ORDERS: ReadonlyArray<{ value: WorkOrder; label: string }> = [
  { value: 'topic', label: 'By Topic' },
  { value: 'due', label: 'Due Date' },
  { value: 'newest', label: 'Newest' },
]

export interface ClassPageProps {
  schoolId: string
  classId: string
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
}

/** One class: its stream and its classwork, every other class one press away, and what is due beside it. */
export function ClassPage({ schoolId, classId, onNavigate, onNotice }: ClassPageProps) {
  const student = useStudentState()
  const known = getDemoClass(classId)
  const school = known ? getDemoSchool(known.schoolId) : null

  useEffect(() => {
    if (!known) logWarn('school', 'class.not_found', 'A class address led to no class.', { schoolId, classId })
  }, [known, schoolId, classId])

  if (!known || !school) {
    return (
      <StateBlock
        art="not-found"
        title="Class Not Found"
        description="The link may be old, or the class has been removed. Ask your teacher for a new link."
        primaryAction={{ label: 'See Your Classes', onClick: () => onNavigate(schoolPath(schoolId)) }}
        testId="class-not-found"
      />
    )
  }
  const cls = { ...known, ...student.classOverrides[known.id] }
  return <OpenClass key={cls.id} cls={cls} school={school} onNavigate={onNavigate} onNotice={onNotice} />
}

function OpenClass({ cls, school, onNavigate, onNotice }: {
  cls: DemoClass
  school: DemoSchool
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
}) {
  const student = useStudentState()
  const { allKnown } = useSiteCourses()
  const coursesById = useMemo(() => new Map(allKnown.map(course => [course.id, course])), [allKnown])
  const classes = useMemo(() => getOrderedSchoolClasses(student, school.id), [student, school.id])
  const [addOpen, setAddOpen] = useState(false)
  const [accoladesOpen, setAccoladesOpen] = useState(false)
  useEffect(() => {
    if (!cls.past) rememberClass(school.id, cls.id)
  }, [cls.id, cls.past, school.id])

  const address = new URLSearchParams(useSearch())
  const asked = address.get('tab')
  const [tab, setTab] = useState<ClassTab>(asked === 'classwork' ? 'classwork' : 'stream')
  useEffect(() => {
    if (asked === 'classwork' || asked === 'stream') setTab(asked)
  }, [asked])

  const [order, setOrder] = useState<WorkOrder>('topic')
  const [topicId, setTopicId] = useState('all')
  const work = classworkOf(cls, coursesById)
  const topics = cls.topics.filter(topic => !topic.archived)
  const inTopic = topicId === 'all' ? work : {
    ...work,
    topics: work.topics.filter(topic => topic.id === topicId),
    finished: work.finished.filter(item => topics.find(topic => topic.id === topicId)?.courseIds.includes(item.course.id)),
  }

  return (
    <Page
      className={`sx-class-page sx-lib-hue-${cls.colour}`}
      testId="page-class"
      title={cls.name}
      lead={
        <span className="sx-class-facts">
          {classMaker(cls)}
          {cls.standing === 'official' && <OfficialMark words={`Official. Made by ${classMaker(cls)}.`} testId="class-standing-badge" />}
          <span className="sx-class-grade">{cls.past ? (cls.pastTerm ?? 'Last Year') : cls.grade}</span>
        </span>
      }
      actions={
        <>
          <ClassMenu cls={cls} onNotice={onNotice} onLeft={() => onNavigate(schoolPath(school.id))} />
          <AccoladesButton testId="school-accolades" onClick={() => setAccoladesOpen(true)} />
          <ClassSwitcher cls={cls} school={school} onNavigate={onNavigate} onAddClass={() => setAddOpen(true)} />
        </>
      }
      sideAt="right"
      sideLabel="Due Soon"
      sideWhenNarrow="below"
      side={<DueSoon classes={classes} coursesById={coursesById} onNavigate={onNavigate} />}
    >
      <div className="sx-class-main">
        <CapsuleControl choices={TABS} value={tab} onChange={setTab} ariaLabel="Class Views" size="large" testId="class-view-tabs" />

        {!cls.past && classHasPendingUpdate(student, cls) && (
          <RowList className="sx-class-update">
            <Row
              title={`${classMaker(cls)} Changed This Class`}
              meta="Your progress stays as it is."
              end={
                <Button
                  size="compact"
                  data-testid="class-update-btn"
                  onClick={() => {
                    acknowledgeClassUpdate(cls.id)
                    logInfo('school', 'class.updated', `Updated ${cls.name}.`, { classId: cls.id })
                    onNotice?.(`${cls.name} is up to date`)
                  }}
                >
                  Update
                </Button>
              }
            />
          </RowList>
        )}

        {tab === 'stream' ? (
          <Stream
            cls={cls}
            coursesById={coursesById}
            highlightLatest={address.get('highlight') === 'latest'}
            onNavigate={onNavigate}
            onOpenClasswork={() => setTab('classwork')}
          />
        ) : (
          <>
            <div className="sx-classwork-bar">
              <FilterMenu
                triggerLabel={topics.find(topic => topic.id === topicId)?.title ?? ORDERS.find(item => item.value === order)!.label}
                triggerAriaLabel="Arrange Classwork"
                ariaLabel="Arrange Classwork"
                filtered={topicId !== 'all'}
                triggerTestId="classwork-sort-trigger"
                groups={[
                  { label: 'Order', options: ORDERS, value: order, onSelect: setOrder, itemTestIdPrefix: 'classwork-sort' },
                  {
                    label: 'Topic',
                    options: [{ value: 'all', label: 'All Topics' }, ...topics.map(topic => ({ value: topic.id, label: topic.title }))],
                    value: topicId,
                    onSelect: setTopicId,
                    itemTestIdPrefix: 'classwork-topic',
                  },
                ]}
              />
            </div>
            <ClassworkView work={inTopic} order={order} onNavigate={onNavigate} />
          </>
        )}
      </div>
      <AddClassSheet
        open={addOpen}
        initialSchoolId={school.id}
        onClose={() => setAddOpen(false)}
        onAdded={(_school, count) => count > 0 && onNotice?.(count === 1 ? 'Added 1 class' : `Added ${count} classes`)}
      />
      <AccoladesSheet open={accoladesOpen} onClose={() => setAccoladesOpen(false)} onNavigate={onNavigate} />
    </Page>
  )
}
