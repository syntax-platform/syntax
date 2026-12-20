import type { CSSProperties, ReactNode } from 'react'
import { Check, Star } from 'lucide-react'
import { isOfficial } from '../courses'
import { OfficialMark } from '../components/OfficialMark'
import { LessonPicture, LessonTile } from '../pixelCards/LessonTile'
import { HUE_BASE_HEX } from '../pixelCards/palette'
import { Sema } from '../sema/Sema'
import { SYNTAX_SEMA } from '../sema/semaLook'
import { TeacherAvatar } from '../student/TeacherAvatar'
import { CoverGrid, pressLink, Row, RowList } from '../ui/page'
import type { Bundle } from './bundles'
import { bundleMaker, countOf, type CommunityCourse, type CommunityMaker } from './community'
import { useCommunity } from './communityHost'
import { FEATURED_IDS } from './communityShelves'

/** The ways Community draws what it holds. Everything here is a real link to that thing's own page. */

export const courseFacts = ({ course }: CommunityCourse) => [course.subject, countOf(course.totalLessons, 'Lesson')].filter(Boolean).join(' · ')

/** Courses to look through, as cards: featured ones say so on the card, and those already added are greyed. `row` is one line that scrolls sideways. */
export function CourseTiles({ courses, row = false }: { courses: readonly CommunityCourse[]; row?: boolean }) {
  const { inLibrary, paths, go } = useCommunity()
  return (
    <CoverGrid className={row ? 'sx-community-row' : undefined}>
      {courses.map(({ course, site }) => {
        const path = paths.course(course.id)
        return (
          <LessonTile
            key={course.id}
            lesson={course}
            line={[!isOfficial(site) && course.author && `by ${course.author}`, course.subject].filter(Boolean).join(' · ')}
            corner={inLibrary.has(course.id) && <Added />}
            added={inLibrary.has(course.id)}
            badge={FEATURED_IDS.includes(course.id) && <Featured />}
            official={isOfficial(site)}
            href={`#${path}`}
            testId={`community-course-${course.id}`}
            onClick={event => pressLink(event, () => go(path))}
          />
        )
      })}
    </CoverGrid>
  )
}

/** The same courses in a list, where what each is about matters more than its picture. */
export function CourseRows({ courses }: { courses: readonly CommunityCourse[] }) {
  const { inLibrary, paths, go } = useCommunity()
  return (
    <RowList className="sx-community-rows">
      {courses.map(item => {
        const { course, site } = item
        const path = paths.course(course.id)
        return (
          <Row
            key={course.id}
            testId={`community-course-${course.id}`}
            icon={
              <span className="sx-community-thumb">
                <LessonPicture lesson={course} />
              </span>
            }
            title={
              <>
                <span className="sx-community-name">{course.name}</span>
                {course.author && <span className="sx-community-by">by {course.author}</span>}
                {isOfficial(site) && <OfficialMark />}
              </>
            }
            meta={site.quietLine}
            end={
              <>
                <span className="sx-community-facts">{courseFacts(item)}</span>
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

/** Picked by hand for Community's front. The same mark wherever the course's card is. */
export function Featured() {
  return (
    <span className="sx-community-featured-mark" title="Featured">
      <Star size={13} strokeWidth={2.6} aria-hidden="true" />
      <span className="sx-community-featured-word">Featured</span>
    </span>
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
export function FeaturedCards({ courses }: { courses: readonly CommunityCourse[] }) {
  const { inLibrary, paths, go } = useCommunity()
  return (
    <ul className="sx-community-featured">
      {courses.map(item => {
        const path = paths.course(item.course.id)
        return (
          <li key={item.course.id}>
            <a
              className="sx-community-feature"
              href={`#${path}`}
              data-testid={`community-featured-${item.course.id}`}
              data-added={inLibrary.has(item.course.id) || undefined}
              onClick={event => pressLink(event, () => go(path))}
            >
              <span className="sx-community-feature-stand" style={{ '--stand-l': HUE_BASE_HEX[item.course.hue].light } as CSSProperties}>
                <LessonPicture lesson={item.course} size="large" />
              </span>
              <span className="sx-community-feature-words">
                <span className="sx-community-feature-name">
                  {item.course.name}
                </span>
                <span className="sx-community-feature-line">{item.site.quietLine}</span>
                <span className="sx-community-feature-facts">
                  {isOfficial(item.site) && <OfficialMark />}
                  {courseFacts(item)}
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

/** A bundle's first courses, held like a hand of cards. */
export function BundleFan({ bundle }: { bundle: Bundle }) {
  const { courses } = useCommunity()
  const inside = bundle.courseIds.flatMap(id => courses.find(item => item.course.id === id)?.course ?? []).slice(0, 3)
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
                <span className="sx-community-bundle-name">{item.name}</span>
                <span className="sx-community-bundle-facts">by {bundleMaker(item)} · {countOf(item.courseIds.length, 'Course')}</span>
              </span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

export function MakerPicture({ maker, size }: { maker: CommunityMaker; size: number }) {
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

export const makerFacts = (maker: CommunityMaker): string =>
  [maker.courses.length > 0 && countOf(maker.courses.length, 'Course'), maker.bundles.length > 0 && countOf(maker.bundles.length, 'Bundle')].filter(Boolean).join(' · ')

export function MakerCards({ makers }: { makers: readonly CommunityMaker[] }) {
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
                  {maker.name}
                  {maker.official && <OfficialMark />}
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
