import { useMemo, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useAccount } from '../../account'
import { CourseCover } from '../../components/CourseCover'
import { logInfo } from '../../core/log'
import {
  markLeftLibrary,
  officialCourses,
  removeSiteExtension,
  reorderInstalledCourse,
  reorderInstalledCourseTo,
  setSiteExtensionEnabled,
  useSiteCourses,
} from '../../courses'
import { Button } from '../../ui/action'
import { ConfirmDialog } from '../../ui/dialog'
import { Key } from '../../ui/key'
import { Row, RowList } from '../../ui/page'
import { Card as Section } from './Card'
import { StateBlock } from '../../ui/state'
import { installOfficialCourseById, installStarterCourses, STARTER_COURSE_IDS } from '../../courses/installCourse'
import { buildCoverCourseForExtension, repairExtensionRecord } from '../extensionsData'
import { readInstalledItems, type InstalledItem } from './installedItems'
import { InstalledRow } from './InstalledRow'
import type { SettingsPageProps } from './SettingsPage'
import { useDragOrder } from './useDragOrder'

const coursePath = (id: string) => `/course/${encodeURIComponent(id)}`

/** What is on this device: turn a course or tool off, put courses in order, remove one, add more. */
export function CoursesSection({ onNavigate, onNotice, addSheet, addOpen, onAddOpen, samples }: SettingsPageProps) {
  const { courses: libraryCourses, extensions } = useSiteCourses({ samples })
  const account = useAccount()
  const [removing, setRemoving] = useState<InstalledItem | null>(null)

  const { courses, tools } = useMemo(() => readInstalledItems(libraryCourses, extensions), [libraryCourses, extensions])
  const ids = useMemo(() => courses.map(course => course.id), [courses])
  const starters = useMemo(
    () => {
      const wanted: readonly string[] = STARTER_COURSE_IDS
      return officialCourses().filter(course => wanted.includes(course.id) && !ids.includes(course.id))
    },
    [ids],
  )

  const reordered = (data: Record<string, string | number>) =>
    logInfo('extensions', 'extensions.reordered', 'Reordered installed lessons.', data)
  const order = useDragOrder(ids, (from, to) => {
    reorderInstalledCourseTo(ids, from, to)
    reordered({ fromId: from, toId: to })
  })

  if (addOpen) {
    return (
      <div className="sx-set-add" data-testid="settings-add-course-panel">
        <Button variant="quiet" className="sx-set-add-back" data-testid="settings-add-close" onClick={() => onAddOpen(false)}>
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          Your Courses
        </Button>
        {addSheet}
      </div>
    )
  }

  const getStarters = () => {
    const added = installStarterCourses()
    onNotice?.(added === 1 ? 'Added 1 starter course' : `Added ${added} starter courses`)
  }

  const turn = (row: InstalledItem, on: boolean) => {
    setSiteExtensionEnabled(row.id, on)
    logInfo('extensions', on ? 'extensions.turned_on' : 'extensions.turned_off', `${row.name} turned ${on ? 'on' : 'off'}.`, { kind: row.kind }, { id: row.id })
  }

  const repair = (row: InstalledItem) => {
    if (!row.item) return
    repairExtensionRecord(row.item)
    logInfo('extensions', 'extensions.repaired', `Repaired ${row.name}.`, { kind: row.kind }, { id: row.id })
    onNotice?.(`${row.name} repaired`)
  }

  const remove = (row: InstalledItem) => {
    setRemoving(null)
    if (row.kind === 'course') markLeftLibrary(row.id)
    const removed = removeSiteExtension(row.id) || row.kind === 'course'
    if (!removed) return
    logInfo('extensions', 'extensions.removed', `Removed ${row.name}.`, { kind: row.kind }, { id: row.id })
    onNotice?.(`${row.name} removed`)
  }

  const rowActions = { onTurn: turn, onRepair: repair, onRemove: setRemoving }

  return (
    <div className="sx-set-stack" data-testid="settings-courses">
      {courses.length === 0 ? (
        <StateBlock
          art="empty"
          title="No Courses Yet"
          description="Start with a few that come with Syntax, or find your own."
          primaryAction={{ label: 'Get Starter Courses', onClick: getStarters, testId: 'settings-get-starters' }}
          secondaryAction={{ label: 'Browse Community', onClick: () => onNavigate('/settings/community'), testId: 'settings-browse-community' }}
          testId="extensions-state-empty"
        />
      ) : (
        <Section
          title="Your Courses"
          control={
            <Key size="small" width="words" tone="quiet" data-testid="settings-add-course" onClick={() => onAddOpen(true)}>
              Add Tools or Files
            </Key>
          }
        >
          <RowList data-testid="page-extensions" {...order.listProps}>
            {courses.map((row, index) => (
              <InstalledRow
                key={row.id}
                row={row}
                {...rowActions}
                dropHere={order.over === row.id}
                onOpen={() => onNavigate(coursePath(row.id))}
                href={`#${coursePath(row.id)}`}
                order={
                  courses.length > 1
                    ? {
                        first: index === 0,
                        last: index === courses.length - 1,
                        move: step => {
                          reorderInstalledCourse(ids, row.id, step)
                          reordered({ id: row.id, delta: step })
                        },
                      }
                    : undefined
                }
              />
            ))}
          </RowList>
        </Section>
      )}

      {tools.length > 0 && (
        <Section title="Tools">
          <RowList>
            {tools.map(row => (
              <InstalledRow key={row.id} row={row} {...rowActions} />
            ))}
          </RowList>
        </Section>
      )}

      {courses.length > 0 && starters.length > 0 && (
        <Section title="Starter Courses" testId="settings-starters">
          <RowList>
            {starters.map(course => (
              <Row
                key={course.id}
                icon={
                  <span className="sx-set-cover">
                    <CourseCover course={buildCoverCourseForExtension(course)} showBadgeSlot={false} showProgressLine={false} />
                  </span>
                }
                title={course.name}
                meta={course.subject}
                end={
                  <Button
                    size="compact"
                    aria-label={`Add ${course.name}`}
                    data-testid={`settings-starter-add-${course.id}`}
                    onClick={() => {
                      if (installOfficialCourseById(course.id)) onNotice?.(`Added ${course.name}`)
                    }}
                  >
                    Add
                  </Button>
                }
              />
            ))}
          </RowList>
        </Section>
      )}

      <ConfirmDialog
        open={removing !== null}
        title={`Remove ${removing?.name ?? 'This'}?`}
        body={
          removing?.kind === 'tool'
            ? 'This takes the tool off this device. You can add it again later.'
            : account
              ? 'This takes these lessons out of your Library. Your progress stays saved, and you can add them again later.'
              : 'This takes these lessons out of your Library. Your progress stays on this device, and you can add them again later.'
        }
        confirmLabel="Remove"
        confirmTone="danger"
        cancelLabel="Keep It"
        testId="extensions-remove-dialog"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) remove(removing)
        }}
      />
    </div>
  )
}
