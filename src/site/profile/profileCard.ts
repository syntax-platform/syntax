import { useSyncExternalStore } from 'react'
import { logWarn } from '../core/log'
import type { CourseCoverHue } from '../library/libraryModel'

/** The colours a banner can be: the covers' own, so a profile belongs to the same family. */
export const BANNER_COLOURS: ReadonlyArray<{ id: CourseCoverHue; label: string }> = [
  { id: 'blue', label: 'Blue' },
  { id: 'violet', label: 'Violet' },
  { id: 'rose', label: 'Rose' },
  { id: 'orange', label: 'Orange' },
  { id: 'amber', label: 'Yellow' },
  { id: 'green', label: 'Green' },
  { id: 'teal', label: 'Teal' },
  { id: 'neutral', label: 'Grey' },
]

/** Long enough for a sentence or two, short enough to stay a line about yourself. */
export const BIO_LIMIT = 160

/** What stands for you: your initial, or the photo on your account. Saved as 'sema', its name from before (N1xxC). */
export type PictureChoice = 'sema' | 'photo'

/** What a learner says about themselves and how they look. Their name and photo come from their account. */
export interface ProfileCard {
  bio: string
  banner: CourseCoverHue
  picture: PictureChoice
}

export const PROFILE_CARD_KEY = 'syntax.profile.v1'
export const DEFAULT_PROFILE_CARD: ProfileCard = { bio: '', banner: 'blue', picture: 'sema' }

/** Anything saved that is not a profile reads as the default, one field at a time. */
export function parseProfileCard(raw: string | null): ProfileCard {
  if (!raw) return DEFAULT_PROFILE_CARD
  try {
    const saved = JSON.parse(raw) as Partial<ProfileCard> | null
    return {
      bio: typeof saved?.bio === 'string' ? saved.bio.slice(0, BIO_LIMIT) : '',
      banner: BANNER_COLOURS.find(colour => colour.id === saved?.banner)?.id ?? DEFAULT_PROFILE_CARD.banner,
      // Saved before the choice existed: the initial.
      picture: saved?.picture === 'photo' ? 'photo' : 'sema',
    }
  } catch {
    return DEFAULT_PROFILE_CARD
  }
}

const listeners = new Set<() => void>()
/** What Edit Profile is trying on. Everything that draws the profile shows it; nothing is saved until Save. */
let tryingOn: ProfileCard | null = null
let cached: { raw: string | null; card: ProfileCard } = { raw: null, card: DEFAULT_PROFILE_CARD }

function read(): ProfileCard {
  if (tryingOn) return tryingOn
  let raw: string | null = null
  try {
    raw = localStorage.getItem(PROFILE_CARD_KEY)
  } catch {
    // Storage cannot be read: the default shows, and saving says what went wrong.
  }
  if (raw !== cached.raw) cached = { raw, card: parseProfileCard(raw) }
  return cached.card
}

/** Shows this card everywhere without saving it. Null puts the saved one back. */
export function tryOnProfileCard(card: ProfileCard | null): void {
  tryingOn = card
  listeners.forEach(listener => listener())
}

/** Keeps the card on this device. False when the browser would not keep it. */
export function saveProfileCard(card: ProfileCard): boolean {
  try {
    localStorage.setItem(PROFILE_CARD_KEY, JSON.stringify({ bio: card.bio.trim().slice(0, BIO_LIMIT), banner: card.banner, picture: card.picture }))
  } catch (error) {
    logWarn('profile', 'profile.card_not_saved', 'Your profile could not be saved on this device.', { error: String(error) })
    return false
  }
  listeners.forEach(listener => listener())
  return true
}

/** The profile as it looks now: what is being tried on in Edit Profile, or what is saved. */
export function useProfileCard(): ProfileCard {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener)
      window.addEventListener('storage', listener)
      return () => {
        listeners.delete(listener)
        window.removeEventListener('storage', listener)
      }
    },
    read,
    () => DEFAULT_PROFILE_CARD,
  )
}
