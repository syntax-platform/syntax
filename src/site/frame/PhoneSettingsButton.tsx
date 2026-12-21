import { useEffect, useState } from 'react'
import { Settings } from 'lucide-react'
import { IconButton } from '../ui/action'
import { routePreloadProps } from './routePreload'

/** Whether the last gear on screen was the open one, so the next can turn from where it was. Null before the first. */
let lastOpen: boolean | null = null

/**
 * Settings on a phone: its own gear in the bar, beside your picture (owner, 2026-12-19). It works as the menu button
 * did: in Settings the same gear sits on a dark plate, and pressing it again takes you back. Crossing over, the gear
 * turns into its new place and the plate grows in or falls away, so it reads as one button changing, not two.
 */
export function PhoneSettingsButton({ open, onPress }: { open: boolean; onPress: () => void }) {
  const [turn] = useState<'in' | 'out' | undefined>(() => (lastOpen === null || lastOpen === open ? undefined : open ? 'in' : 'out'))
  useEffect(() => {
    lastOpen = open
  }, [open])

  return (
    <IconButton
      className="sx-phone-settings-btn"
      aria-label={open ? 'Close Settings' : 'Settings'}
      data-open={open || undefined}
      data-turn={turn}
      data-testid="phone-settings-button"
      onClick={onPress}
      {...(!open ? routePreloadProps('/settings') : {})}
    >
      <Settings size={19} strokeWidth={2} aria-hidden="true" />
    </IconButton>
  )
}
