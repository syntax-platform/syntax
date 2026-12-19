import type { ReactNode } from 'react'
import { BadgeCheck, Check } from 'lucide-react'
import { CourseCover } from '../components/CourseCover'
import { Sema } from '../sema/Sema'
import { TeacherAvatar } from '../student/TeacherAvatar'
import { CourseCard } from '../ui/card'
import { CoverGrid, pressLink, Row, RowList } from '../ui/page'
import { bundleCover, type Bundle } from './bundles'
import { ARRIVED_ON, bundleMaker, countOf, dayOf, type CommunityLesson, type Maker } from './community'
import { communityBundlePath, communityLessonPath, communityMakerPath } from './communityPath'

/** The ways Community draws what it holds. Everything here is a real link to that thing's own page. */

type Go = (path: string) => void

export function Official() {
  return <BadgeCheck className="sx-community-official" size={16} strokeWidth={2.2} role="img" aria-label="Official" />
}

/** A name that may wrap, with the mark kept beside its last word. */
function MarkedName({ name, official }: { name: string; official: boolean }) {
  if (!official) return name
  const last = name.lastIndexOf(' ') + 1
  return <>{name.slice(0, last)}<span className="sx-community-last-word">{name.slice(last)}<Official /></span></>
}

export const lessonFacts = ({ course }: CommunityLesson) => [course.subject, countOf(course.totalLessons, 'Lesson')].filter(Boolean).join(' · ')

/** Things to add: picture, name by maker, what it is about, and its facts. */
export function LessonRows({
  lessons,
  inLibrary,
  onNavigate,
  showArrived = false,
}: {
  lessons: readonly CommunityLesson[]
  inLibrary: ReadonlySet<string>
  onNavigate: Go
  /** On New: each starts with the day it arrived. */
  showArrived?: boolean
}) {
  return (
    <RowList className="sx-community-rows">
      {lessons.map(lesson => {
        const { course, site } = lesson
        const path = communityLessonPath(course.id)
        const day = showArrived ? ARRIVED_ON.get(course.id) : undefined
        return (
          <Row
            key={course.id}
            testId={`community-lesson-${course.id}`}
            icon={
              <span className="sx-community-thumb">
                <CourseCover course={course} showBadgeSlot={false} showProgressLine={false} />
              </span>
            }
            title={
              <>
                <span className="sx-community-name">{course.name}</span>
                <span className="sx-community-by">by {course.author}</span>
                {course.author === 'Syntax' && <Official />}
              </>
            }
            meta={day ? `New on ${dayOf(day)} · ${site.quietLine}` : site.quietLine}
            end={
              <>
                <span className="sx-community-facts">{lessonFacts(lesson)}</span>
                {inLibrary.has(course.id) && <Added />}
              </>
            }
            href={`#${path}`}
            onPress={() => onNavigate(path)}
          />
        )
      })}
    </RowList>
  )
}

export function Added() {
  return (
    <span className="sx-community-added">
      <Check size={15} strokeWidth={2.4} aria-hidden="true" />
      Added
    </span>
  )
}

/** The two picked by hand: a wide card each, its picture beside its words. */
export function FeaturedCards({ lessons, inLibrary, onNavigate }: { lessons: readonly CommunityLesson[]; inLibrary: ReadonlySet<string>; onNavigate: Go }) {
  return (
    <ul className="sx-community-featured">
      {lessons.map(item => {
        const path = communityLessonPath(item.course.id)
        return (
          <li key={item.course.id}>
            <a
              className="sx-community-feature"
              href={`#${path}`}
              data-testid={`community-featured-${item.course.id}`}
              onClick={event => pressLink(event, () => onNavigate(path))}
            >
              <span className="sx-community-feature-cover">
                <CourseCover course={item.course} showBadgeSlot={false} showProgressLine={false} />
              </span>
              <span className="sx-community-feature-words">
                <span className="sx-community-feature-name">
                  <MarkedName name={item.course.name} official={item.course.author === 'Syntax'} />
                </span>
                <span className="sx-community-feature-line">{item.site.quietLine}</span>
                <span className="sx-community-feature-facts">
                  {lessonFacts(item)}
                  {inLibrary.has(item.course.id) && <Added />}
                </span>
              </span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

export function BundleGrid({ bundles, onNavigate }: { bundles: readonly Bundle[]; onNavigate: Go }) {
  return (
    <CoverGrid className="sx-community-bundles">
      {bundles.map(item => {
        const path = communityBundlePath(item.id)
        return (
          <div key={item.id} className="sx-community-pile">
            <CourseCard
              course={{ ...bundleCover(item), name: item.name }}
              showProgressLine={false}
              href={`#${path}`}
              meta={
                <span className="sx-library-made-by">
                  <span>by {bundleMaker(item)} · {countOf(item.courseIds.length, 'Lesson')}</span>
                  {item.standing === 'official' && <Official />}
                </span>
              }
              testId={`community-bundle-${item.id}`}
              onClick={event => pressLink(event, () => onNavigate(path))}
            />
          </div>
        )
      })}
    </CoverGrid>
  )
}

export function MakerPicture({ maker, size }: { maker: Maker; size: number }) {
  return (
    <span className="sx-community-face" style={{ width: size, height: size }} aria-hidden="true">
      {maker.avatar ? (
        <TeacherAvatar avatar={maker.avatar} name={maker.name} size={size} />
      ) : (
        <Sema variant="face" size={Math.round(size * 0.94)} state="idle" interactive={false} followCursor={false} animationPaused decorative />
      )}
    </span>
  )
}

export const makerFacts = (maker: Maker): string =>
  [maker.lessons.length > 0 && countOf(maker.lessons.length, 'Lesson'), maker.bundles.length > 0 && countOf(maker.bundles.length, 'Bundle')].filter(Boolean).join(' · ')

export function MakerCards({ makers, onNavigate }: { makers: readonly Maker[]; onNavigate: Go }) {
  return (
    <ul className="sx-community-makers">
      {makers.map(maker => {
        const path = communityMakerPath(maker.name)
        return (
          <li key={maker.name}>
            <a className="sx-community-maker" href={`#${path}`} data-testid={`community-maker-${maker.name}`} onClick={event => pressLink(event, () => onNavigate(path))}>
              <MakerPicture maker={maker} size={48} />
              <span className="sx-community-maker-words">
                <span className="sx-community-maker-name">
                  <MarkedName name={maker.name} official={maker.name === 'Syntax'} />
                </span>
                <span className="sx-community-maker-facts">{makerFacts(maker)}</span>
              </span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

/** One of the quiet cards down the side of an item's page. */
export function SideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="sx-community-side-card" aria-label={title}>
      <h2>{title}</h2>
      {children}
    </section>
  )
}
