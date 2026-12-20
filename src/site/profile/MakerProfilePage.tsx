// Visitor view of another maker's profile (/maker/:id), using Profile's exact existing head and Island style.
import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { listMakerPublishedCourses, type MakerInfo } from '../create/space/createClient'
import { Button } from '../ui/action'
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
    void listMakerPublishedCourses(makerId).then(reply => {
      if (!cancelled && reply.ok) setMaker(reply.value.maker)
    })
    return () => {
      cancelled = true
    }
  }, [makerId])

  const displayName = maker?.name || makerId

  return (
    <section className="sx-profile-page" aria-label={`${displayName}'s Profile`} data-testid="page-maker-profile">
      <div style={{ marginBottom: 14 }}>
        <Button variant="outline" className="sx-back-bubble" onClick={() => onNavigate('/')} data-testid="maker-profile-back">
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          <span className="sx-back-bubble-label">Back</span>
        </Button>
      </div>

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
              {displayName}
            </h1>
          </div>
          <p className="sx-profile-bio" data-quiet>
            Course maker on Syntax
          </p>
        </div>
      </ProfileHead>

      <div className="sx-pt-stack" style={{ marginTop: 22 }}>
        <MadeCoursesIsland userId={makerId} isOwner={false} makerName={displayName} onNavigate={onNavigate} />
      </div>
    </section>
  )
}
