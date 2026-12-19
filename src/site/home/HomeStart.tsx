import type { ReactNode } from 'react'
import { schoolIsOn } from '../core/schoolSwitch'
import { LessonObject } from '../pixelCards/LessonTile'
import type { DemoSchool } from '../student/demoData'
import { SchoolCrest } from '../student/SchoolCrest'

/** The dice: lessons of every kind, before you have any of your own. */
const PICK_PICTURE = { id: 'sample-counting-arrangements', hue: 'rose', art: 'dice' } as const

/**
 * A new account with nothing: one choice with two ways in. The way you chose when you joined comes first and is
 * the raised one.
 */
export function HomeStart({
  mode,
  school,
  inSchool,
  onJoin,
  onPick,
}: {
  mode: 'school' | 'solo'
  /** Whose crest stands on the first way in. */
  school: DemoSchool
  /** Already in a school, with no class yet. */
  inSchool: boolean
  onJoin: () => void
  onPick: () => void
}) {
  const join = (
    <Way
      key="join"
      first={mode === 'school'}
      picture={<SchoolCrest school={school} size={88} />}
      title={inSchool ? 'Add a Class' : 'Join Your School'}
      about="See what your teachers set and when it is due."
      testId="home-first-step-join"
      onPress={onJoin}
    />
  )
  const pick = (
    <Way
      key="pick"
      first={mode === 'solo'}
      picture={<LessonObject lesson={PICK_PICTURE} className="sx-home-way-object" />}
      title="Pick Some Lessons"
      about="Learn anything you like, at your own speed."
      testId="home-first-step-add"
      onPress={onPick}
    />
  )
  return (
    <div className="sx-home-start" data-testid="home-first-step">
      {/* Joining a school waits until School is back (DECISIONS N87). */}
      {!schoolIsOn() ? pick : mode === 'school' ? [join, pick] : [pick, join]}
    </div>
  )
}

function Way({
  first,
  picture,
  title,
  about,
  testId,
  onPress,
}: {
  first: boolean
  picture: ReactNode
  title: string
  about: string
  testId: string
  onPress: () => void
}) {
  return (
    <button
      type="button"
      className={first ? 'sx-home-way sx-key-choice' : 'sx-home-way'}
      data-skip-target={first || undefined}
      data-testid={testId}
      onClick={onPress}
    >
      <span className="sx-home-way-picture">{picture}</span>
      <span className="sx-home-way-title">{title}</span>
      <span className="sx-home-way-about">{about}</span>
    </button>
  )
}
