import { notify } from '../../../notice/notify'
import { INTRO_PLAYED_SESSION_KEY, INTRO_WELCOME_SEEN_KEY, playIntroNow } from '../../../welcome/welcomeIntro'
import { isLabEnabled } from '../../labs'
import { prefersReducedMotion } from '../../theme/reducedMotion'
import { freshPage } from './devDoor'

const still = (): boolean => {
  if (!prefersReducedMotion()) return false
  notify('This device asks for less motion, so the welcome does not play.', { source: 'dev' })
  return true
}

/** The welcome has no screen of its own, so it is played here. */
export const WELCOMES = [
  { id: 'welcome-now', label: 'Play It Now', play: () => { if (!still()) void playIntroNow() } },
  {
    id: 'welcome-first', label: 'As the First Open',
    // A page that opens by itself may make no sound until it is pressed, which is part of what is seen.
    play: () => {
      if (still()) return
      if (!isLabEnabled('welcomeIntro')) return void notify('Welcome Intro is off in Setup, so the first open has none.', { source: 'dev' })
      localStorage.removeItem(INTRO_WELCOME_SEEN_KEY)
      sessionStorage.removeItem(INTRO_PLAYED_SESSION_KEY)
      freshPage.open('/')
    },
  },
] as const
