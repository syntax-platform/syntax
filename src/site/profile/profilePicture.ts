import type { SiteAccount } from '../account'
import { useProfileCard, type PictureChoice } from './profileCard'

/**
 * What every profile picture shows: the photo on your account, or your initial on your banner's colour
 * (InitialPicture, DECISIONS N1xxC). The person's own choice, for everyone.
 */
export type ShownPicture = { kind: 'photo'; url: string } | { kind: 'initial' }

/** The photo shows only when it was chosen and the account has one; otherwise the initial. */
export function shownPicture(account: SiteAccount | null, choice: PictureChoice): ShownPicture {
  return choice === 'photo' && account?.avatarUrl ? { kind: 'photo', url: account.avatarUrl } : { kind: 'initial' }
}

export function useShownPicture(account: SiteAccount | null): ShownPicture {
  return shownPicture(account, useProfileCard().picture)
}
