// The bench for drawings: /draw.html?page=angles, in the lesson's own screen.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig } from 'framer-motion'
import '@fontsource-variable/plus-jakarta-sans'
import '../../site/core/theme/tokens.css'
import { newCourse, type CourseDoc, type PageDoc } from '@syntax-platform/course'
import { siteCourseFromDoc } from '../../site/courses/fromDoc'
import { siteCourseKinds } from '../../site/course/kinds'
import { DRAWINGS } from '../../site/course/pages'
import { LessonScreen } from '../../site/lesson/screen/LessonScreen'
import { ByHandPage, byHandKind } from './ByHand'
import { GYM } from './gym'
import { SCENES } from './scenes'
import { WRITTEN } from './written'

siteCourseKinds.register(byHandKind)
DRAWINGS['by-hand'] = { draw: (page, context) => <ByHandPage page={page} context={context} />, wide: true }

const byHand = Object.keys(SCENES).map(id => ({ id, name: id, pages: [{ id, kind: 'by-hand', input: { scene: id } } as PageDoc] }))
const written = Object.entries(WRITTEN).map(([id, input]) => ({ id, name: id, pages: [{ id, kind: 'take-hold', input } as PageDoc] }))
const doc: CourseDoc = { ...newCourse('draw-bench', 'Drawings'), freeOrder: true, lessons: [GYM, ...byHand, ...written] }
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
