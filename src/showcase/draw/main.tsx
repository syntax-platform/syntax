// The bench for drawings: /draw.html?page=angles, in the lesson's own screen.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig } from 'framer-motion'
import '@fontsource-variable/plus-jakarta-sans'
import '../../site/core/theme/tokens.css'
import { checkKeypad } from '../../../packages/course/src/work/keypad'
import { Course, newCourse, type CourseDoc, type PageDoc } from '@syntax-platform/course'
import { siteCourseFromDoc } from '../../site/courses/fromDoc'
import { LessonScreen } from '../../site/lesson/screen/LessonScreen'
import { GYM } from './gym'
import { WRITTEN } from './written'

const gym = { ...GYM, pages: GYM.pages.map(page => {
  if (page.kind !== 'keypad') return page
  const worked = checkKeypad(page.input)
  if (!worked.ok) throw new Error(`${page.id}: ${JSON.stringify(worked.problems)}`)
  return { ...page, input: worked.input }
}) } as typeof GYM
const tried = import.meta.glob<unknown>('./trial/*.json', { eager: true, import: 'default' })
const written = [...Object.entries(WRITTEN), ...Object.entries(tried).map(([path, input]) => [`t-${path.split('/').pop()!.slice(0, -5)}`, input] as const)].map(([id, input]) => ({ id, name: id, pages: [(input && typeof input === 'object' && 'kind' in input ? { ...input, id } : { id, kind: 'take-hold', input }) as PageDoc] }))
const doc: CourseDoc = Course.parse({ ...newCourse('draw-bench', 'Drawings'), freeOrder: true, lessons: [gym, ...gym.pages.map(page => ({ id: `gym-${page.id}`, name: page.id, pages: [page] })), ...written] })
const course = siteCourseFromDoc(doc)

function Bench() {
  const [id, setId] = useState(new URLSearchParams(location.search).get('page') ?? doc.lessons[0]!.id)
  const go = (next: string) => { history.replaceState(null, '', `?page=${next}${location.search.includes('dark') ? '&theme=dark' : ''}`); setId(next) }
  return <LessonScreen key={id} course={course} lessonId={id} lessonName={id} onNavigate={path => go(path.split('/').pop()!)} onClose={() => go(doc.lessons[0]!.id)} />
}

createRoot(document.getElementById('root')!).render(
  <LazyMotion features={() => import('../../site/core/motionFeatures').then(mod => mod.default)} strict>
    <MotionConfig reducedMotion="user"><Bench /></MotionConfig>
  </LazyMotion>,
)
