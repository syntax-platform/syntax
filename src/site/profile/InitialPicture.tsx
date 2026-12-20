import type { CSSProperties } from 'react'
import type { CourseCoverHue } from '../library/libraryModel'
import { HUE_BASE_HEX } from '../pixelCards/palette'
import { useProfileCard } from './profileCard'
import './initialPicture.css'

/**
 * The picture of someone with no photo chosen: the first letter of their name on their banner's colour, so it is
 * theirs and matches their profile (DECISIONS N1xxC). It fills the round space it is put in. Without a colour it is
 * yours, in your own banner's colour.
 */
export function InitialPicture({ name, colour, testId }: { name: string; colour?: CourseCoverHue; testId?: string }) {
  const own = useProfileCard().banner
  const hue = HUE_BASE_HEX[colour ?? own]
  const letter = Array.from(name.trim() || '?')[0]!.toLocaleUpperCase()
  const style = { '--initial-l': hue.light, '--initial-d': hue.dark } as CSSProperties
  return (
    <span className="sx-initial" style={style} aria-hidden="true" data-testid={testId}>
      <span>{letter}</span>
    </span>
  )
}
