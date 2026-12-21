import type { CSSProperties, MouseEvent, ReactNode } from 'react'
import { shelfOf } from '@syntax-platform/course'
import { BookOpen, Check, FileText, Layers, Star } from 'lucide-react'
import { isOfficial } from '../courses'
import { OfficialMark } from '../components/OfficialMark'
import { LessonPicture } from '../pixelCards/LessonTile'
import { InitialPicture } from '../profile/InitialPicture'
import { Key } from '../ui/key'
import { pressLink } from '../ui/page'
import { StateBlock } from '../ui/state'
import { missingFrom, type Bundle } from './bundles'
import { countOf, makerHue, subjectsOf, type CommunityCourse, type CommunityMaker } from './community'
import { useCommunity } from './communityHost'
import { FEATURED_IDS } from './communityShelves'
import { rememberCarry } from './carry'
import '../components/courseCover.css'

/** The ways Community draws what it holds. Everything here is a real link to that thing's own page. */

/** A link inside Community: a real address, opened in place. */
export function useLink() {
  const { go } = useCommunity()
  return (path: string) => ({ href: `#${path}`, onClick: (event: MouseEvent<HTMLAnchorElement>) => pressLink(event, () => go(path)) })
}

/** A card holding links of its own (its name, its maker): pressing anywhere else on it opens it. */
function useCard(path: string) {
  const { go } = useCommunity()
  return (event: MouseEvent) => {
    if (!(event.target as Element).closest('a,button')) go(path)
  }
}

/** A link to someone's profile. What it shows of them (picture, name) carries into the page it opens. */
function useMakerLink() {
  const { paths } = useCommunity()
  const link = useLink()
  return (name: string) => {
    const to = link(paths.maker(name))
    return {
      ...to,
      onClick: (event: MouseEvent<HTMLAnchorElement>) => {
        rememberCarry(event.currentTarget)
        to.onClick(event)
      },
    }
  }
}

export function Face({ name, size }: { name: string; size: number }) {
  return (
    <span className="cp-face" style={{ '--face': `${size}px` } as CSSProperties} aria-hidden="true" data-carry="face">
      <InitialPicture name={name} colour={makerHue(name)} />
    </span>
  )
}

function By({ name, official }: { name: string; official: boolean }) {
  const makerLink = useMakerLink()
  return (
    <span className="cp-by">
      by <a {...makerLink(name)} data-carry="name">{name}</a>
      {official && <OfficialMark size={14} />}
    </span>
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
    <span className="cp-added">
      <Check size={15} strokeWidth={2.6} aria-hidden="true" />
      Added
    </span>
  )
}

/** Modrinth-inspired horizontal course card in Syntax's own style: cover, title + maker, description, tags, and real course stats. */
function CourseRow({ item, byline }: { item: CommunityCourse; about: boolean; byline: boolean }) {
  const { paths, inLibrary } = useCommunity()
  const { course, site } = item
  const path = paths.course(course.id)
  const link = useLink()
  const added = inLibrary.has(course.id)
  const subject = shelfOf(course.subject)
  const pages = site.lessons.reduce((sum, step) => sum + (step.pages?.length ?? 0), 0)
  return (
    <li
      className={`cp-mrow sx-lib-hue-${course.hue}`}
      data-added={added || undefined}
      data-testid={`community-course-${course.id}`}
      onClick={useCard(path)}
    >
      <span className="cp-mrow-pic"><LessonPicture lesson={course} /></span>
      <div className="cp-mrow-main">
        <div className="cp-mrow-top">
          <a className="cp-mrow-title" {...link(path)}>{course.name}</a>
          {byline && course.author && <By name={course.author} official={isOfficial(site)} />}
          {FEATURED_IDS.includes(course.id) && <Featured />}
        </div>
        {site.quietLine && <p className="cp-mrow-desc">{site.quietLine}</p>}
        <div className="cp-mrow-tags">
          <span className="cp-tag">{subject}</span>
          {added && <Added />}
        </div>
      </div>
      <div className="cp-mrow-stats" aria-label="Course size">
        <span className="cp-stat">
          <BookOpen size={14} strokeWidth={2} aria-hidden="true" />
          <strong>{course.totalLessons}</strong>
          <span>{course.totalLessons === 1 ? 'lesson' : 'lessons'}</span>
        </span>
        {pages > 0 && (
          <span className="cp-stat">
            <FileText size={14} strokeWidth={2} aria-hidden="true" />
            <strong>{pages}</strong>
            <span>{pages === 1 ? 'page' : 'pages'}</span>
          </span>
        )}
      </div>
    </li>
  )
}

/** Courses as Modrinth-style horizontal rows. */
export function CourseRows({ courses, about = false, byline = true }: { courses: readonly CommunityCourse[]; about?: boolean; byline?: boolean }) {
  return (
    <ul className="cp-mrows" data-about={about || undefined}>
      {courses.map(item => <CourseRow key={item.course.id} item={item} about={about} byline={byline} />)}
    </ul>
  )
}

/** A featured course: big, in its own colour, with the key to add it. */
export function FeatureCard({ item }: { item: CommunityCourse }) {
  const { paths, inLibrary, addCourse } = useCommunity()
  const link = useLink()
  const { course, site } = item
  const path = paths.course(course.id)
  const added = inLibrary.has(course.id)
  return (
    <li className={`cp-feature sx-lib-hue-${course.hue}`} data-added={added || undefined} onClick={useCard(path)} data-testid={`community-featured-${course.id}`}>
      <span className="cp-feature-pic"><LessonPicture lesson={course} size="large" /></span>
      <div className="cp-feature-words">
        <h3><a {...link(path)}>{course.name}</a></h3>
        <p className="cp-feature-about">{site.quietLine}</p>
        <p className="cp-facts">
          {course.author && <By name={course.author} official={isOfficial(site)} />}
          <span>{countOf(course.totalLessons, 'Lesson')}</span>
        </p>
        <div className="cp-feature-act">
          {added ? <Added /> : <Key size="small" width="words" onClick={() => addCourse.run(site)}>{addCourse.label}</Key>}
        </div>
      </div>
    </li>
  )
}

/** A bundle's first three courses, each a little over the last. */
export function BundlePics({ bundle }: { bundle: Bundle }) {
  const { courses } = useCommunity()
  const inside = bundle.courseIds.flatMap(id => courses.find(item => item.course.id === id) ?? [])
  return (
    <span className="cp-bundle-pics" aria-hidden="true">
      {inside.slice(0, 3).map(item => <LessonPicture key={item.course.id} lesson={item.course} />)}
    </span>
  )
}

export function BundleCards({ bundles, byline = true }: { bundles: readonly Bundle[]; byline?: boolean }) {
  return <ul className="cp-bundles">{bundles.map(bundle => <BundleCard key={bundle.id} bundle={bundle} byline={byline} />)}</ul>
}

function BundleCard({ bundle, byline }: { bundle: Bundle; byline: boolean }) {
  const { paths, inLibrary } = useCommunity()
  const link = useLink()
  const path = paths.bundle(bundle.id)
  const added = missingFrom(bundle, inLibrary).length === 0
  return (
    <li className="cp-bundle" data-added={added || undefined} onClick={useCard(path)} data-testid={`community-bundle-${bundle.id}`}>
      <BundlePics bundle={bundle} />
      <span className="cp-bundle-words">
        <a className="cp-bundle-name" {...link(path)}>{bundle.name}</a>
        <span className="cp-facts">
          {byline && <By name={bundle.maker} official />}
          <span>{countOf(bundle.courseIds.length, 'Course')}</span>
        </span>
      </span>
      {added && <Added />}
    </li>
  )
}

/** The people who make courses, each a rich card that opens their profile. */
export function People({ makers }: { makers: readonly CommunityMaker[] }) {
  const makerLink = useMakerLink()
  return (
    <ul className="cp-mpeople">
      {makers.map(maker => {
        const subjects = subjectsOf(maker)
        const lessons = maker.courses.reduce((sum, item) => sum + item.course.totalLessons, 0)
        return (
          <li key={maker.name}>
            <a className="cp-mperson" {...makerLink(maker.name)} data-testid={`community-maker-${maker.name}`}>
              <Face name={maker.name} size={56} />
              <span className="cp-mperson-main">
                <span className="cp-person-name" data-carry="name">
                  <span>{maker.name}</span>
                  {maker.official && <OfficialMark size={15} />}
                </span>
                <span className="cp-mperson-bio">
                  {maker.official ? 'Official courses built by the Syntax team.' : 'Shares interactive courses on Syntax.'}
                </span>
                <span className="cp-mrow-tags">
                  {subjects.slice(0, 3).map(sub => <span key={sub} className="cp-tag">{sub}</span>)}
                </span>
              </span>
              <span className="cp-mperson-stats">
                <span className="cp-stat">
                  <Layers size={13} strokeWidth={2} aria-hidden="true" />
                  <strong>{maker.courses.length}</strong>
                  <span>{maker.courses.length === 1 ? 'course' : 'courses'}</span>
                </span>
                <span className="cp-stat">
                  <BookOpen size={13} strokeWidth={2} aria-hidden="true" />
                  <strong>{lessons}</strong>
                  <span>{lessons === 1 ? 'lesson' : 'lessons'}</span>
                </span>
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

export function Nothing({ query, onClear }: { query: string; onClear: () => void }) {
  const said = query.trim().slice(0, 40)
  return (
    <StateBlock
      art="search"
      title={said ? `Nothing Matches "${said}"` : 'Nothing Matches These Filters'}
      description="Try fewer words, or show everything again."
      primaryAction={{ label: 'Show Everything', onClick: onClear, testId: 'community-clear' }}
      testId="community-nothing"
    />
  )
}
