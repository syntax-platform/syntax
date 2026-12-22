// Visitor view of another maker's profile (/maker/:id), using Profile's exact existing head and Island style.
import { useEffect, useState } from 'react'
import { listMakerPublishedCourses, type MakerInfo } from '../create/space/createClient'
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
  const [maker, setMaker] = useState<MakerInfo | null>(null)

  useEffect(() => {
    let cancelled = false
    setMaker(null)
    void listMakerPublishedCourses(makerId).then(reply => {
      if (cancelled) return
      // The courses below say what went wrong; the name is only not known.
      setMaker(reply.ok ? reply.value.maker : { id: makerId, name: 'Course Maker', official: false })
    })
    return () => {
      cancelled = true
    }
  }, [makerId])

  const displayName = maker?.name ?? ''

  return (
    <section className="sx-profile-page" aria-label={displayName ? `${displayName}'s Profile` : 'Profile'} data-testid="page-maker-profile">
      <ProfileHead
        picture={
          <div className="sx-profile-avatar-shell">
            <InitialPicture name={displayName} />
          </div>
        }
        banner="teal"
        categories={[]}
        isPhone={isPhone}
        highlightedCategoryIds={null}
        pinnedCategoryId={null}
        activeTooltipCategoryId={null}
        onPlanetHover={() => {}}
        onPlanetFocus={() => {}}
        onPlanetToggle={() => {}}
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
        </div>
      </ProfileHead>

      <div className="sx-pt-stack" style={{ marginTop: 22 }}>
        <MadeCoursesIsland userId={makerId} isOwner={false} makerName={displayName || 'This Maker'} onNavigate={onNavigate} />
      </div>
    </section>
  )
}
