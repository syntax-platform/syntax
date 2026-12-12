// The three AIs a learner can already open, and which one they used last.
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

const AI_KEY = 'syntax.create.ai'

let remembered: AiName | null = null

function readStored(): AiName | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const value = localStorage.getItem(AI_KEY)
    if (value === 'chatgpt' || value === 'gemini' || value === 'claude') return value
  } catch {
    // The choice is a convenience. The buttons still work.
  }
  return null
}

export function rememberedAi(): AiName | null {
  if (remembered) return remembered
  remembered = readStored()
  return remembered
}

export function rememberAi(ai: AiName): void {
  remembered = ai
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(AI_KEY, ai)
  } catch {
    // Remembering the choice is optional when the device cannot store it.
  }
}

export function aiChoice(ai: AiName): AiChoice {
  return AI_CHOICES.find(choice => choice.id === ai) ?? AI_CHOICES[0]
}

export function resetRememberedAiForTest(): void {
  remembered = null
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(AI_KEY)
  } catch {
    // Tests clear storage themselves when this throws.
  }
}
