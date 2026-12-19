import { Check } from 'lucide-react'
import { CourseCover } from '../components/CourseCover'
import { getNextLessonForCourse } from '../courses'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { getCourseState } from '../library/libraryModel'
import { Key } from '../ui/key'
import { pressLink, Row, RowList, Section } from '../ui/page'
import { StateBlock } from '../ui/state'
import { bundleCover, COMMUNITY_BUNDLES, missingFrom } from './bundles'
import { ARRIVED_ON, bundleMaker, countOf, dayOf, readMakers, type CommunityLesson } from './community'
import { Added, BundleGrid, LessonRows, makerFacts, MakerPicture, Official, SideCard } from './CommunityLists'
import { communityBundlePath, communityMakerPath } from './communityPath'
import { ItemPage } from './ItemPage'
import type { CommunityProps, useCommunity } from './useCommunity'

type ItemProps = Pick<CommunityProps, 'onNavigate' | 'onNotice'> & { id: string; community: ReturnType<typeof useCommunity> }

const OPEN_WORDS = { 'not-started': 'Start', 'in-progress': 'Continue', finished: 'Open Again' } as const

/** What a learner does on each kind of page, in their own words. Reading is in every lesson, so it is not listed. */
const DOES: Record<string, string> = {
  'choose-one': 'Choose an Answer',
  'choose-many': 'Choose Several',
  keypad: 'Work It Out',
  'match-pairs': 'Match Pairs',
  'put-in-order': 'Put in Order',
  'build-from-tiles': 'Build From Tiles',
  plot: 'Move a Graph',
}

export function CommunityLessonPage({ id, community, onNavigate, onNotice }: ItemProps) {
  const { lessons, mine, inLibrary } = community
  const item = lessons.find(lesson => lesson.course.id === id)
  if (!item) return <NotOnCommunity what="Lesson" onNavigate={onNavigate} />

  const { site } = item
  const added = mine.get(id)
  const course = added ? siteCourseToLibraryCourse(added) : item.course
  const finished = new Set(added?.progress.completedLessonIds)
  const pages = site.lessons.reduce((sum, step) => sum + (step.pages?.length ?? 0), 0)
  const does = [...new Set(site.lessons.flatMap(step => step.pages?.map(page => page.kind) ?? []))].flatMap(kind => DOES[kind] ?? [])
  const bundles = COMMUNITY_BUNDLES.filter(bundle => bundle.courseIds.includes(id))
  const arrived = ARRIVED_ON.get(id)
  const more = alike(item, lessons)
  const maker = { name: site.author, path: communityMakerPath(site.author) }

  return (
    <ItemPage
      testId="community-lesson-page"
      trail={{ label: 'Lessons', path: '/community/lessons' }}
      picture={<CourseCover course={item.course} size="lead" showBadgeSlot={false} showProgressLine={false} />}
      name={site.name}
      badge={site.author === 'Syntax' && <Official />}
      maker={maker}
      about={site.quietLine}
      facts={[site.subject, countOf(site.lessons.length, 'Lesson')].filter((fact): fact is string => Boolean(fact))}
      onNavigate={onNavigate}
      onNotice={onNotice}
      action={
        added ? (
          <Key size="small" width="words" data-testid="community-start" onClick={() => community.start(added, getNextLessonForCourse(added).lessonId)}>
            {OPEN_WORDS[getCourseState(course)]}
          </Key>
        ) : (
          <Key size="small" width="words" data-testid="community-add" onClick={() => community.addLesson(site)}>
            Add to Library
          </Key>
        )
      }
      side={
        <>
          {does.length > 0 && (
            <SideCard title="What You Do">
              <ul className="sx-community-tags">{does.map(word => <li key={word}>{word}</li>)}</ul>
            </SideCard>
          )}
          <SideCard title="Details">
            <Facts
              rows={[
                ['Subject', site.subject],
                ['Lessons', String(site.lessons.length)],
                ['Pages', pages > 0 ? String(pages) : null],
                ['Made By', site.author],
                ['New On', arrived ? dayOf(arrived) : null],
                ['In Your Library', added ? 'Yes' : 'Not Yet'],
              ]}
            />
          </SideCard>
          {bundles.length > 0 && (
            <SideCard title={bundles.length === 1 ? 'In This Bundle' : 'In These Bundles'}>
              <ul className="sx-community-side-links">
                {bundles.map(bundle => {
                  const path = communityBundlePath(bundle.id)
                  return (
                    <li key={bundle.id}>
                      <a href={`#${path}`} onClick={event => pressLink(event, () => onNavigate(path))}>
                        <span>{bundle.name}</span>
                        <small>{countOf(bundle.courseIds.length, 'Lesson')} by {bundleMaker(bundle)}</small>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </SideCard>
          )}
        </>
      }
    >
      <Section title="Lessons" testId="community-inside">
        <RowList className="sx-community-steps">
          {site.lessons.map((step, index) => (
            <Row
              key={step.id}
              icon={<span className="sx-community-step-number" data-done={finished.has(step.id) || undefined}>{finished.has(step.id) ? <Check size={15} strokeWidth={3} role="img" aria-label="Finished" /> : index + 1}</span>}
              title={step.name}
              meta={step.pages?.length ? countOf(step.pages.length, 'Page') : undefined}
              onPress={added ? () => community.start(added, step.id) : undefined}
            />
          ))}
        </RowList>
      </Section>
      {more.length > 0 && (
        <Section title="More Like This" testId="community-more">
          <LessonRows lessons={more} inLibrary={inLibrary} onNavigate={onNavigate} />
        </Section>
      )}
    </ItemPage>
  )
}

/** Up to three more: the same subject first, then whatever else there is that is not in the Library's way. */
function alike(item: CommunityLesson, lessons: readonly CommunityLesson[]): CommunityLesson[] {
  return lessons.filter(lesson => lesson !== item && lesson.course.subject === item.course.subject).slice(0, 3)
}

export function CommunityBundlePage({ id, community, onNavigate, onNotice }: ItemProps) {
  const { lessons, inLibrary } = community
  const bundle = COMMUNITY_BUNDLES.find(item => item.id === id)
  if (!bundle) return <NotOnCommunity what="Bundle" onNavigate={onNavigate} />

  const inside = bundle.courseIds.flatMap(courseId => lessons.find(lesson => lesson.course.id === courseId) ?? [])
  const subjects = [...new Set(inside.flatMap(lesson => lesson.course.subject ?? []))]
  const missing = missingFrom(bundle, inLibrary).length
  const total = bundle.courseIds.length
  const maker = bundleMaker(bundle)
  const others = COMMUNITY_BUNDLES.filter(item => item.id !== id)

  return (
    <ItemPage
      testId="community-bundle-page"
      trail={{ label: 'Bundles', path: '/community/bundles' }}
      picture={<span className="sx-community-pile"><CourseCover course={bundleCover(bundle)} size="lead" showBadgeSlot={false} showProgressLine={false} /></span>}
      name={bundle.name}
      badge={bundle.standing === 'official' && <Official />}
      maker={{ name: maker, path: communityMakerPath(maker) }}
      about={bundle.description}
      facts={[countOf(total, 'Lesson'), ...(bundle.standing === 'ai' ? ['Made With AI'] : [])]}
      onNavigate={onNavigate}
      onNotice={onNotice}
      action={
        missing > 0 ? (
          <Key size="small" width="words" data-testid="community-bundle-add" onClick={() => community.addWhole(bundle)}>
            {missing === total ? `Add ${countOf(total, 'Lesson')}` : `Add ${missing} More`}
          </Key>
        ) : (
          <Key size="small" width="words" data-testid="community-bundle-see" onClick={() => onNavigate(`/library?bundle=${encodeURIComponent(bundle.id)}`)}>
            See in Your Library
          </Key>
        )
      }
      side={
        <SideCard title="Details">
          <Facts
            rows={[
              [subjects.length === 1 ? 'Subject' : 'Subjects', subjects.join(', ')],
              ['Lessons', String(total)],
              ['Made By', maker],
              ['In Your Library', missing === 0 ? 'All of It' : missing === total ? 'Not Yet' : `${total - missing} of ${total}`],
            ]}
          />
        </SideCard>
      }
    >
      <Section title="Inside This Bundle" testId="community-inside">
        <LessonRows lessons={inside} inLibrary={inLibrary} onNavigate={onNavigate} />
      </Section>
      {others.length > 0 && (
        <Section title="Other Bundles">
          <BundleGrid bundles={others} onNavigate={onNavigate} />
        </Section>
      )}
    </ItemPage>
  )
}

export function CommunityMakerPage({ id, community, onNavigate, onNotice }: ItemProps) {
  const { lessons, inLibrary } = community
  const maker = readMakers(lessons).find(item => item.name === id)
  if (!maker) return <NotOnCommunity what="Maker" onNavigate={onNavigate} />
  const subjects = [...new Set([...maker.lessons.map(lesson => lesson.course.subject), ...maker.bundles.flatMap(bundle => bundle.courseIds.map(courseId => lessons.find(lesson => lesson.course.id === courseId)?.course.subject))])].filter(
    (subject): subject is string => Boolean(subject),
  )
  const owned = maker.lessons.filter(lesson => inLibrary.has(lesson.course.id)).length
  return (
    <ItemPage
      testId="community-maker-page"
      trail={{ label: 'Makers', path: '/community/makers' }}
      round
      picture={<MakerPicture maker={maker} size={112} />}
      name={maker.name}
      badge={maker.name === 'Syntax' && <Official />}
      about={maker.name === 'Syntax' ? 'The lessons that come with Syntax, made by the people who build it.' : 'Shares lessons on Community.'}
      facts={[makerFacts(maker)]}
      onNavigate={onNavigate}
      onNotice={onNotice}
      action={owned > 0 && <Added />}
      side={
        <SideCard title="Teaches">
          <ul className="sx-community-tags">{subjects.map(subject => <li key={subject}>{subject}</li>)}</ul>
        </SideCard>
      }
    >
      {maker.bundles.length > 0 && (
        <Section title="Bundles">
          <BundleGrid bundles={maker.bundles} onNavigate={onNavigate} />
        </Section>
      )}
      {maker.lessons.length > 0 && (
        <Section title="Lessons">
          <LessonRows lessons={maker.lessons} inLibrary={inLibrary} onNavigate={onNavigate} />
        </Section>
      )}
    </ItemPage>
  )
}

function Facts({ rows }: { rows: ReadonlyArray<readonly [string, string | null]> }) {
  return (
    <dl className="sx-community-details">
      {rows.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  )
}

function NotOnCommunity({ what, onNavigate }: { what: string; onNavigate: (path: string) => void }) {
  return (
    <StateBlock
      art="not-found"
      title={`This ${what} Is Not on Community`}
      description="It may have been taken down, or the link may be wrong."
      primaryAction={{ label: 'See Community', onClick: () => onNavigate('/community'), testId: 'community-missing-back' }}
      testId="community-missing"
    />
  )
}
