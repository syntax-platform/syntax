import type { CSSProperties, ReactNode } from 'react'
import { BadgeCheck, Check } from 'lucide-react'
import { LessonPicture, LessonTile } from '../pixelCards/LessonTile'
import { HUE_BASE_HEX } from '../pixelCards/palette'
import { Sema } from '../sema/Sema'
import { SYNTAX_SEMA } from '../sema/semaLook'
import { TeacherAvatar } from '../student/TeacherAvatar'
import { CoverGrid, pressLink, Row, RowList } from '../ui/page'
import type { Bundle } from './bundles'
import { bundleMaker, countOf, type CommunityLesson, type Maker } from './community'
import { useCommunity } from './communityHost'

/** The ways Community draws what it holds. Everything here is a real link to that thing's own page. */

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

/** Lessons to look through, as cards. */
export function LessonTiles({ lessons }: { lessons: readonly CommunityLesson[] }) {
  const { inLibrary, paths, go } = useCommunity()
  return (
    <CoverGrid>
      {lessons.map(lesson => {
        const { course } = lesson
        const path = paths.lesson(course.id)
        return (
          <LessonTile
            key={course.id}
            lesson={course}
            line={[`by ${course.author}`, course.subject].filter(Boolean).join(' · ')}
            corner={inLibrary.has(course.id) && <Added />}
            href={`#${path}`}
            testId={`community-lesson-${course.id}`}
            onClick={event => pressLink(event, () => go(path))}
          />
        )
      })}
    </CoverGrid>
  )
}

/** The same lessons in a list, where what each is about matters more than its picture. */
export function LessonRows({ lessons }: { lessons: readonly CommunityLesson[] }) {
  const { inLibrary, paths, go } = useCommunity()
  return (
    <RowList className="sx-community-rows">
      {lessons.map(lesson => {
        const { course, site } = lesson
        const path = paths.lesson(course.id)
        return (
          <Row
            key={course.id}
            testId={`community-lesson-${course.id}`}
            icon={
              <span className="sx-community-thumb">
                <LessonPicture lesson={course} />
              </span>
            }
            title={
              <>
                <span className="sx-community-name">{course.name}</span>
                <span className="sx-community-by">by {course.author}</span>
                {course.author === 'Syntax' && <Official />}
              </>
            }
            meta={site.quietLine}
            end={
              <>
                <span className="sx-community-facts">{lessonFacts(lesson)}</span>
                {inLibrary.has(course.id) && <Added />}
              </>
            }
            href={`#${path}`}
            onPress={() => go(path)}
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
export function FeaturedCards({ lessons }: { lessons: readonly CommunityLesson[] }) {
  const { inLibrary, paths, go } = useCommunity()
  return (
    <ul className="sx-community-featured">
      {lessons.map(item => {
        const path = paths.lesson(item.course.id)
        return (
          <li key={item.course.id}>
            <a
              className="sx-community-feature"
              href={`#${path}`}
              data-testid={`community-featured-${item.course.id}`}
              onClick={event => pressLink(event, () => go(path))}
            >
              <span className="sx-community-feature-stand" style={{ '--stand-l': HUE_BASE_HEX[item.course.hue].light } as CSSProperties}>
                <LessonPicture lesson={item.course} size="large" />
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

/** A bundle's first lessons, held like a hand of cards. */
export function BundleFan({ bundle }: { bundle: Bundle }) {
  const { lessons } = useCommunity()
  const inside = bundle.courseIds.flatMap(id => lessons.find(lesson => lesson.course.id === id)?.course ?? []).slice(0, 3)
  return (
    <span className="sx-community-fan" data-cards={inside.length} aria-hidden="true">
      {inside.map(course => <LessonPicture key={course.id} lesson={course} />)}
    </span>
  )
}

/** `row`: on a phone, a row you swipe along, for a page where the bundles are one part among others. */
export function BundleGrid({ bundles, row = false }: { bundles: readonly Bundle[]; row?: boolean }) {
  const { paths, go } = useCommunity()
  return (
    <ul className={row ? 'sx-community-bundles sx-community-bundles-row' : 'sx-community-bundles'}>
      {bundles.map(item => {
        const path = paths.bundle(item.id)
        return (
          <li key={item.id}>
            <a
              className="sx-community-bundle"
              href={`#${path}`}
              data-testid={`community-bundle-${item.id}`}
              style={{ '--stand-l': HUE_BASE_HEX[item.colour].light } as CSSProperties}
              onClick={event => pressLink(event, () => go(path))}
            >
              <BundleFan bundle={item} />
              <span className="sx-community-bundle-words">
                <span className="sx-community-bundle-name"><MarkedName name={item.name} official={item.standing === 'official'} /></span>
                <span className="sx-community-bundle-facts">by {bundleMaker(item)} · {countOf(item.courseIds.length, 'Lesson')}</span>
              </span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

export function MakerPicture({ maker, size }: { maker: Maker; size: number }) {
  return (
    <span className="sx-community-face" style={{ width: size, height: size }} aria-hidden="true">
      {maker.avatar ? (
        <TeacherAvatar avatar={maker.avatar} name={maker.name} size={size} />
      ) : (
        <Sema {...SYNTAX_SEMA} variant="face" size={Math.round(size * 0.94)} state="idle" interactive={false} followCursor={false} animationPaused decorative />
      )}
    </span>
  )
}

export const makerFacts = (maker: Maker): string =>
  [maker.lessons.length > 0 && countOf(maker.lessons.length, 'Lesson'), maker.bundles.length > 0 && countOf(maker.bundles.length, 'Bundle')].filter(Boolean).join(' · ')

export function MakerCards({ makers }: { makers: readonly Maker[] }) {
  const { paths, go } = useCommunity()
  return (
    <ul className="sx-community-makers">
      {makers.map(maker => {
        const path = paths.maker(maker.name)
        return (
          <li key={maker.name}>
            <a className="sx-community-maker" href={`#${path}`} data-testid={`community-maker-${maker.name}`} onClick={event => pressLink(event, () => go(path))}>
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
