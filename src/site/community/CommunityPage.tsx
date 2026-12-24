import { CommunityHostProvider } from './communityHost'
import { COMMUNITY } from './communityPath'
import { CommunityScreens } from './CommunityScreens'
import { useLibraryHost } from './useLibraryHost'

export { publishedCoursesSoon } from './communityHost'

/** Community: every course, bundle and maker, for everyone. Only adding to a Library takes an account. */
export function CommunityPage({ path, signedIn, onNavigate, onNotice }: {
  path: string
  signedIn: boolean
  onNavigate: (path: string) => void
  onNotice: (message: string) => void
}) {
  const host = useLibraryHost({ signedIn, onNavigate, onNotice })
  return (
    <section aria-label="Community" data-testid="page-community">
      <h1 className="sx-sr-only">Community</h1>
      <CommunityHostProvider value={host}>
        <CommunityScreens screen={COMMUNITY.parse(path)} />
      </CommunityHostProvider>
    </section>
  )
}
