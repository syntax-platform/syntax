// How to set Syntax up inside each AI, once, so every course after that is one message in that AI.
// Each AI keeps standing instructions in its own place: a project in ChatGPT and Claude, a Gem in
// Gemini. Checked against each AI's own help pages on 2026-12-12. Where that place is missing (a
// school or young person's account, a plan without it), the first message of a new chat does the same.
import type { AiName } from '../contract'

export interface ConnectStep {
  title: string
  detail: string
}

export interface ConnectRoute {
  /** Where "Open" goes: as close to making the place as the AI allows. */
  openHref: string
  /** Shown under the AI's name in the list. */
  via: string
  make: ConnectStep
  paste: ConnectStep
  ask: ConnectStep
  /** What to do when the account has no such place, or the place will not hold the instructions. */
  fallback: string
}

const NEW_CHAT = 'Paste the instructions as the first message of a new chat instead, and keep using that chat.'

export const CONNECT_ROUTES: Record<AiName, ConnectRoute> = {
  chatgpt: {
    openHref: 'https://chatgpt.com/',
    via: 'With a ChatGPT project',
    make: { title: 'Make a project called Syntax', detail: 'Open ChatGPT. In the sidebar, press New project.' },
    paste: {
      title: 'Paste the instructions into it',
      detail: 'In the project, press the three dots, then Project settings. Paste into Instructions and save.',
    },
    ask: { title: 'Ask for a course', detail: 'Start a chat in the Syntax project and say what you want to learn.' },
    fallback: `No projects on your account, or it says the text is too long? ${NEW_CHAT}`,
  },
  gemini: {
    openHref: 'https://gemini.google.com/gems/create',
    via: 'With a Gemini Gem',
    make: { title: 'Make a Gem called Syntax', detail: 'Open goes straight to a new Gem. Give it the name Syntax.' },
    paste: { title: 'Paste the instructions into it', detail: 'Paste into Instructions, then press Save.' },
    ask: { title: 'Ask for a course', detail: 'Open the Syntax Gem and say what you want to learn.' },
    fallback: `No Gems on your account, or it says the text is too long? ${NEW_CHAT}`,
  },
  claude: {
    openHref: 'https://claude.ai/projects',
    via: 'With a Claude project',
    make: { title: 'Make a project called Syntax', detail: 'Open goes to your projects. Press New project.' },
    paste: {
      title: 'Paste the instructions into it',
      detail: 'In the project, press Set project instructions. Paste and save.',
    },
    ask: { title: 'Ask for a course', detail: 'Start a chat in the Syntax project and say what you want to learn.' },
    fallback: `No projects on your account, or it says the text is too long? ${NEW_CHAT}`,
  },
}
