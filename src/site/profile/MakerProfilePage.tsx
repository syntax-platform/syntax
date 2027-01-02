// Visitor view of another maker's profile (/maker/:id), using Profile's exact existing head and Island style.
import { useMemo } from 'react'
import { ContributorTag } from '../maker/ContributorTag'
import { planetsOf } from '../maker/planets'
import { colourOf, makerPerson } from '../maker/person'
import { useMakerProfile } from '../maker/profile'
import { NotHerePage } from '../pages/Placeholders'
import { usePhone } from '../ui/useMedia'
import { InitialPicture } from './InitialPicture'
import { MadeCoursesIsland } from './MadeCoursesIsland'
import { ProfileHead } from './ProfileHead'
import './profile.css'

export function MakerProfilePage({
  makerId,
  onNavigate,
}: {
  makerId: string
  onNavigate: (path: string) => void
}) {
  const isPhone = usePhone()
  const { answer } = useMakerProfile(makerId)
  const courses = answer?.ok ? answer.value.courses : null
  const planets = useMemo(() => planetsOf(courses ?? []), [courses])

  if (answer && !answer.ok && answer.missing) return <NotHerePage path={`/maker/${makerId}`} onNavigate={onNavigate} />
  // The courses below say what went wrong; the name is only not known.
  const displayName = answer ? (answer.ok ? answer.value.maker.name : 'Course Maker') : ''
  const colour = colourOf(makerPerson({ id: makerId, name: displayName, official: false }))

  return (
    <section className="sx-profile-page" aria-label={displayName ? `${displayName}'s Profile` : 'Profile'} data-testid="page-maker-profile">
      <ProfileHead
        picture={
          <div className="sx-profile-avatar-shell">
            <InitialPicture name={displayName} colour={colour} />
          </div>
        }
        banner={colour}
        categories={planets}
        isPhone={isPhone}
      >
        <div className="sx-profile-words">
          <div className="sx-profile-name-row">
            <h1 className="sx-profile-id-name" data-testid="maker-profile-name">
              {displayName || <i className="sx-wait sx-shape" style={{ width: 180, height: '1em' }} role="status" aria-label="Loading Profile" />}
            </h1>
          </div>
          <p className="sx-profile-bio" data-quiet>
            Course maker on Syntax
          </p>
          {answer?.ok && answer.value.maker.github && <div className="sx-profile-badges"><ContributorTag /></div>}
        </div>
      </ProfileHead>

      <div className="sx-pt-stack" style={{ marginTop: 22 }}>
        <MadeCoursesIsland userId={makerId} isOwner={false} makerName={displayName || 'This Maker'} onNavigate={onNavigate} />
      </div>
    </section>
  )
}
