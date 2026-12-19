import type { SiteAccount } from '../account'
import { useProfileCard, type PictureChoice } from './profileCard'

/** What every profile picture shows: the photo on your account, or your Sema. The person's own choice, for everyone. */
export type ShownPicture = { kind: 'photo'; url: string } | { kind: 'sema' }

/** The photo shows only when it was chosen and the account has one; otherwise Sema. */
export function shownPicture(account: SiteAccount | null, choice: PictureChoice): ShownPicture {
  return choice === 'photo' && account?.avatarUrl ? { kind: 'photo', url: account.avatarUrl } : { kind: 'sema' }
}

export function useShownPicture(account: SiteAccount | null): ShownPicture {
  return shownPicture(account, useProfileCard().picture)
}
