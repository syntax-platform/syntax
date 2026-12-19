import { useEffect, type ReactNode } from 'react'
import { logWarn } from '../core/log'
import { CommunityBrowser } from './CommunityBrowser'
import { CommunityFailed, CommunityMissing } from './CommunityStates'
import { CommunityBundlePage, CommunityLessonPage, CommunityMakerPage } from './CommunityItems'
import { useCommunity } from './communityHost'
import type { CommunityScreen } from './communityPath'
import './community.css'

const ITEM_PAGES = { lesson: CommunityLessonPage, bundle: CommunityBundlePage, maker: CommunityMakerPage }

/** Any screen of Community: one of its lists, or the page of one thing on it. */
export function CommunityScreens({ screen, end }: { screen: CommunityScreen | null; end?: ReactNode }) {
  const { failed } = useCommunity()
  useEffect(() => {
    if (screen === null) logWarn('community', 'community.page_missing', 'A Community address led nowhere.')
  }, [screen])

  if (screen === null) return <CommunityMissing what="Page" />
  if (screen.kind === 'place') return <CommunityBrowser key={screen.view} view={screen.view} end={end} />
  if (failed) return <CommunityFailed />
  const Item = ITEM_PAGES[screen.kind]
  return <Item key={screen.id} id={screen.id} />
}
