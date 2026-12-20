import { PROTOTYPE_COURSE_ID, PROTOTYPE_COURSE_NAME, PROTOTYPE_PAGES } from '../src/site/create/aiWindow/prototypeCourse'
const pages = PROTOTYPE_PAGES.slice(0, 4).map((p, i) => ({ lessonId: `lesson-${Math.floor(i / 2) + 1}`, lessonName: p.lessonName, page: p.page }))
const lessons: any[] = []
for (const p of pages) { let l = lessons.find(x => x.id === p.lessonId); if (!l) lessons.push(l = { id: p.lessonId, name: p.lessonName, pages: [] }); l.pages.push({ id: p.page.id, kind: p.page.kind, task: p.page.task ?? '' }) }
const now = Date.now()
console.log(JSON.stringify({ runId: 'mcp_trial', aiName: 'Claude', connected: true, state: 'finished', line: 'Made four pages', startedAt: now - 9000, updatedAt: now, endedAt: now,
  courseId: PROTOTYPE_COURSE_ID, courseName: PROTOTYPE_COURSE_NAME, courseStatus: 'draft', version: 4, publishedVersion: null, maker: null,
  active: { courseId: PROTOTYPE_COURSE_ID, lessonId: pages[3].lessonId, pageId: pages[3].page.id }, outline: { lessons }, pages }))
