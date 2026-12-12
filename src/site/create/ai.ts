// The three AIs a learner can already open.
import type { AiName } from './contract'
import chatgpt from './brand/chatgpt.svg'
import claude from './brand/claude.svg'
import gemini from './brand/gemini.svg'

export interface AiChoice {
  id: AiName
  label: string
  href: string
  mark: string
}

export const AI_CHOICES: readonly AiChoice[] = [
  { id: 'chatgpt', label: 'ChatGPT', href: 'https://chatgpt.com/', mark: chatgpt },
  { id: 'gemini', label: 'Gemini', href: 'https://gemini.google.com/app', mark: gemini },
  { id: 'claude', label: 'Claude', href: 'https://claude.ai/new', mark: claude },
]

export function aiChoice(ai: AiName): AiChoice {
  return AI_CHOICES.find(choice => choice.id === ai) ?? AI_CHOICES[0]
}
