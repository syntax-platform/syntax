// Everything that waits for an admin, the most pressing first: what an AI asks for, new releases, then problems.
import type { CourseRow, ReportRow, RequestRow } from './contract'
import { useList, useRead, type Answer } from './adminData'

export type Wait = { id: string } & (
  | { kind: 'request'; request: RequestRow }
  | { kind: 'course'; course: CourseRow }
  | { kind: 'report'; report: ReportRow }
)

export function useWaiting() {
  const requests = useRead('list_requests')
  const courses = useList('find_courses', { show: 'waiting' }, course => course.courseId)
  const reports = useList('list_reports', { show: 'open' }, report => report.reportId)
  const states = [requests.state, courses.state, reports.state]
  const state: Answer<unknown>['state'] = states.includes('failed') ? 'failed' : states.includes('coming') ? 'coming' : 'here'
  const items: Wait[] = [
    ...(requests.value?.items ?? []).map(request => ({ id: `request-${request.requestId}`, kind: 'request' as const, request })),
    ...courses.items.map(course => ({ id: `course-${course.courseId}`, kind: 'course' as const, course })),
    ...reports.items.map(report => ({ id: `report-${report.reportId}`, kind: 'report' as const, report })),
  ]
  const more = courses.more || reports.more ? () => { courses.more?.(); reports.more?.() } : undefined
  return {
    state, items, more,
    say: requests.say ?? courses.say ?? reports.say,
    total: (requests.value?.total ?? 0) + courses.total + reports.total,
    loading: courses.loading || reports.loading,
  }
}
