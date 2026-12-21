// TRIAL (trial/step4-manage): ideas for managing your own courses. Numbers here are made up for the pictures.
import { Eye, Globe, Lock, PencilLine, RotateCcw, Sparkles, Users } from 'lucide-react'
import type { MadeCourse } from '../createClient'
import { Island, IslandHeader } from '../../../ui/island'
import { Button } from '../../../ui/action'
import { Key } from '../../../ui/key'

export type Standing = 'draft' | 'only-you' | 'published'

export function standingOf(course: MadeCourse): Standing {
  if (course.listed) return 'published'
  return course.draft ? 'draft' : 'only-you'
}

export const STANDING_WORDS: Record<Standing, string> = { draft: 'Draft', 'only-you': 'Only You', published: 'Published' }

export function hasUnpublished(course: MadeCourse): boolean {
  return course.listed && course.publishedVersion != null && course.version > course.publishedVersion
}

export function StandingChip({ course, pill = false }: { course: MadeCourse; pill?: boolean }) {
  const standing = standingOf(course)
  const Icon = standing === 'published' ? Globe : standing === 'draft' ? PencilLine : Lock
  return (
    <span className="sx-trial-standing-row">
      <span className={`sx-trial-standing${pill ? ' is-pill' : ''}`} data-standing={standing}>
        <Icon size={13} strokeWidth={2} aria-hidden="true" />
        {STANDING_WORDS[standing]}
      </span>
      {hasUnpublished(course) && <span className="sx-trial-changed">Changes Not Published</span>}
    </span>
  )
}

export type ManageTab = 'pages' | 'listing' | 'versions' | 'players'
export const MANAGE_TABS = [
  { value: 'pages' as const, label: 'Pages' },
  { value: 'listing' as const, label: 'Listing' },
  { value: 'versions' as const, label: 'Versions' },
  { value: 'players' as const, label: 'Players' },
]

export function ListingPanel({ course, cover }: { course: MadeCourse; cover: React.ReactNode }) {
  const standing = standingOf(course)
  return (
    <Island as="section" className="sx-trial-panel">
      <IslandHeader title="How People Find It" />
      <div className="sx-trial-listing">
        <div className="sx-trial-listing-card">
          <div className="sx-trial-listing-cover">{cover}</div>
          <span className="sx-trial-listing-name">{course.name}</span>
          <span className="sx-trial-listing-meta">
            {course.subject ?? 'No subject yet'} · {course.lessons} lessons · By {course.maker?.name ?? 'Dev'}
          </span>
        </div>
        <dl className="sx-trial-facts">
          <div><dt>Who Can Play It</dt><dd>{standing === 'published' ? 'Anyone, in Community' : standing === 'draft' ? 'Only you, while it is made' : 'Only you'}</dd></div>
          <div><dt>Subject</dt><dd>{course.subject ?? 'Not set'}</dd></div>
          <div><dt>Description</dt><dd>{course.description ?? 'Not written yet'}</dd></div>
          <div><dt>Link</dt><dd>syntax.example/c/{course.id.slice(-8)}</dd></div>
        </dl>
      </div>
    </Island>
  )
}

const VERSIONS = [
  { n: 4, by: 'Claude', what: 'Rewrote the hint on page 12 and added two pages on averages.', when: '25 min ago', published: false },
  { n: 3, by: 'You', what: 'Changed the words of the first lesson.', when: 'Yesterday', published: false },
  { n: 2, by: 'Claude', what: 'Added the lesson on lines that rise together.', when: 'Dec 16', published: false },
  { n: 1, by: 'Claude', what: 'Made the course: four lessons, 34 pages.', when: 'Dec 14', published: true },
]

export function VersionsPanel({ course, onPublish }: { course: MadeCourse; onPublish: () => void }) {
  const live = course.listed ? course.publishedVersion ?? 0 : 0
  return (
    <Island as="section" className="sx-trial-panel">
      <IslandHeader
        title="Versions"
        action={
          course.listed && hasUnpublished(course) ? (
            <Key size="small" width="words" onClick={onPublish}>
              <Globe size={15} strokeWidth={2} aria-hidden="true" />
              Publish Version {course.version}
            </Key>
          ) : undefined
        }
      />
      <ol className="sx-trial-versions">
        {VERSIONS.filter(v => v.n <= course.version).map(v => (
          <li key={v.n} className="sx-trial-version" data-live={v.n === live || undefined}>
            <span className="sx-trial-version-n">{v.n}</span>
            <span className="sx-trial-version-words">
              <span className="sx-trial-version-what">{v.what}</span>
              <span className="sx-trial-version-meta">
                {v.by === 'You' ? <PencilLine size={12} aria-hidden="true" /> : <Sparkles size={12} aria-hidden="true" />} {v.by} · {v.when}
              </span>
            </span>
            {v.n === live ? (
              <span className="sx-trial-live">What People Play</span>
            ) : (
              <Button variant="quiet" className="sx-trial-version-btn">
                <RotateCcw size={14} aria-hidden="true" /> Go Back to This
              </Button>
            )}
          </li>
        ))}
      </ol>
    </Island>
  )
}

const DAYS = [3, 5, 4, 8, 12, 9, 14, 11, 16, 13, 18, 22, 19, 24]

export function PlayersPanel({ course }: { course: MadeCourse }) {
  if (!course.listed) {
    return (
      <Island as="section" className="sx-trial-panel">
        <IslandHeader title="Players" />
        <p className="sx-trial-quiet">
          <Users size={16} aria-hidden="true" /> Only you can play it now. Publish it to see who plays and where they get stuck.
        </p>
      </Island>
    )
  }
  const most = Math.max(...DAYS)
  return (
    <Island as="section" className="sx-trial-panel">
      <IslandHeader title="Players" />
      <div className="sx-trial-stats">
        <div className="sx-trial-stat"><span className="sx-trial-stat-n">184</span><span className="sx-trial-stat-l">Played It</span></div>
        <div className="sx-trial-stat"><span className="sx-trial-stat-n">61</span><span className="sx-trial-stat-l">Finished It</span></div>
        <div className="sx-trial-stat"><span className="sx-trial-stat-n">12</span><span className="sx-trial-stat-l">Added It</span></div>
      </div>
      <div className="sx-trial-chart" aria-label="People who played it each day, last two weeks">
        {DAYS.map((d, i) => (
          <span key={i} className="sx-trial-bar" style={{ transform: `scaleY(${d / most})` }} />
        ))}
      </div>
      <span className="sx-trial-chart-foot">Each day, the last two weeks</span>
      <IslandHeader title="Where People Get Stuck" as="h3" />
      <ul className="sx-trial-stuck">
        <li><span className="sx-trial-stuck-page">Page 12 · Where Does the Axis Start?</span><span className="sx-trial-stuck-n">41% right first try</span></li>
        <li><span className="sx-trial-stuck-page">Page 27 · Two Lines Rise Together</span><span className="sx-trial-stuck-n">55% right first try</span></li>
      </ul>
    </Island>
  )
}

export function OwnerStrip({ course, onManage }: { course: MadeCourse; onManage: () => void }) {
  return (
    <div className="sx-trial-owner" role="note">
      <Eye size={15} aria-hidden="true" />
      <span className="sx-trial-owner-words">Your Course · {STANDING_WORDS[standingOf(course)]}</span>
      <Button variant="quiet" onClick={onManage}>Manage</Button>
    </div>
  )
}
