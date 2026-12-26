import { mediaIs } from '../core/media'

/** Held in a hand: the row of places is under the thumb, and going from one to another is a swap with nothing sliding. */
export const HAND = '(max-width: 899px)'

export const inHand = (): boolean => mediaIs(HAND)
