import { memo, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { shelfOf } from '@syntax-platform/course'
import { Check, Star } from 'lucide-react'
import { isOfficial } from '../courses'
import { OfficialMark } from '../components/OfficialMark'
import { CourseGround, courseColorVars } from '../home/HomeDecor'
import { LessonObject, LessonPicture } from '../pixelCards/LessonTile'
import { InitialPicture } from '../profile/InitialPicture'
import { Key } from '../ui/key'
import { pressLink } from '../ui/page'
import { StateBlock } from '../ui/state'
import { missingFrom, type Bundle } from './bundles'
import { countOf, makerHue, subjectsOf, type CommunityCourse, type CommunityMaker } from './community'
import { useCommunity } from './communityHost'
import { COMMUNITY } from './communityPath'
import { FEATURED_IDS } from './communityShelves'
import { rememberCarry } from './carry'
import '../components/courseCover.css'

/** The ways Community draws what it holds. Everything here is a real link to that thing's own page. */

/** A link inside Community: a real address, opened in place. */
export function useLink() {
  const { go } = useCommunity()
  return (path: string) => ({ href: path, onClick: (event: MouseEvent<HTMLAnchorElement>) => pressLink(event, () => go(path)) })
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
  const link = useLink()
  return (name: string) => {
    const to = link(COMMUNITY.maker(name))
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
function Featured() {
  return (
    <span className="sx-community-featured-mark" title="Featured">
      <Star size={13} strokeWidth={2.6} aria-hidden="true" />
      <span className="sx-community-featured-word">Featured</span>
    </span>
  )
}

function Added() {
  return (
    <span className="cp-added">
      <Check size={15} strokeWidth={2.6} aria-hidden="true" />
      Added
    </span>
  )
}

/** A course's colour, pattern and picture, filling the card it is on, the same as its row in the Library. */
export function Cover({ course }: { course: CommunityCourse['course'] }) {
  return (
    <span className="cp-cover" aria-hidden="true">
      <CourseGround courseId={course.id} />
      <LessonObject lesson={course} className="cp-cover-object" />
    </span>
  )
}

/** A course in a list: its cover, and on its darker side the name, who made it, its subject and size. */
const CourseRow = memo(function CourseRow({ item, about, byline }: { item: CommunityCourse; about: boolean; byline: boolean }) {
  const { inLibrary } = useCommunity()
  const { course, site } = item
  const path = COMMUNITY.course(course.id)
  const link = useLink()
  const added = inLibrary.has(course.id)
  return (
    <li className="cp-row cp-colour" style={courseColorVars(course.hue)} data-added={added || undefined} data-about={about || undefined} data-testid={`community-course-${course.id}`} onClick={useCard(path)}>
      <Cover course={course} />
      <span className="cp-row-words">
        <span className="cp-row-name">
          <a {...link(path)}>{course.name}</a>
          {FEATURED_IDS.includes(course.id) && <Featured />}
        </span>
        {about && site.quietLine && <span className="cp-row-about">{site.quietLine}</span>}
        {byline && course.author && <span className="cp-facts"><By name={course.author} official={isOfficial(site)} /></span>}
        {added ? <Added /> : (
          <span className="cp-facts">
            {byline && <span>{shelfOf(course.subject)}</span>}
            {site.level && <span>{site.level}</span>}
            <span>{countOf(course.totalLessons, 'Lesson')}</span>
          </span>
        )}
      </span>
    </li>
  )
})

/** Courses as rows. `about` adds what each is about, one to a line; `byline` says who made it, left out on their own page. */
export function CourseRows({ courses, about = false, byline = true }: { courses: readonly CommunityCourse[]; about?: boolean; byline?: boolean }) {
  return (
    <ul className="cp-rows" data-about={about || undefined}>
      {courses.map(item => <CourseRow key={item.course.id} item={item} about={about} byline={byline} />)}
    </ul>
  )
}

/** A card has room for one thought, so it says the first sentence whole and not three lines cut off. */
const firstSentence = (text: string) => text.match(/^.+?[.!?](?=\s+[A-Z]|\s*$)/)?.[0] ?? text

/** A course put forward: its cover at its largest, with the key to add it. */
export function FeatureCard({ item, testId }: { item: CommunityCourse; testId: string }) {
  const { inLibrary, addCourse } = useCommunity()
  const link = useLink()
  const { course, site } = item
  const path = COMMUNITY.course(course.id)
  const added = inLibrary.has(course.id)
  return (
    <li className="cp-feature cp-colour" style={courseColorVars(course.hue)} data-added={added || undefined} onClick={useCard(path)} data-testid={`${testId}-${course.id}`}>
      <Cover course={course} />
      <div className="cp-feature-words">
        <h3><a {...link(path)}>{course.name}</a></h3>
        {site.quietLine && <p className="cp-feature-about">{firstSentence(site.quietLine)}</p>}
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
  const { inLibrary } = useCommunity()
  const link = useLink()
  const path = COMMUNITY.bundle(bundle.id)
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

/** The people who make courses, each a card that opens their profile. */
export function People({ makers }: { makers: readonly CommunityMaker[] }) {
  const makerLink = useMakerLink()
  return (
    <ul className="cp-people">
      {makers.map(maker => (
        <li key={maker.name}>
          <a className="cp-person" {...makerLink(maker.name)} data-testid={`community-maker-${maker.name}`}>
            <Face name={maker.name} size={56} />
            <span className="cp-person-words">
              {/* The name and its mark move as one, so the mark never comes loose on the way (carry.ts). */}
              <span className="cp-person-name" data-carry="name">
                <span>{maker.name}</span>
                {maker.official && <OfficialMark size={15} />}
              </span>
              <span className="cp-person-facts">{countOf(maker.courses.length, 'Course')} · {subjectsOf(maker).join(', ')}</span>
            </span>
          </a>
        </li>
      ))}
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
