// An AI that reads a finished course and answers in JSON: the solver, the checker and the judge.
import { ask, closeChat, type Answer } from './ai.ts'

export interface Read<T> { found: T; asked: Answer[] }

/** Asked once more only when what came back cannot be read. */
export async function readAs<T>(model: string, prompt: string, fits: (value: unknown) => value is T): Promise<Read<T>> {
  const asked: Answer[] = []
  for (let attempt = 0; attempt < 2; attempt++) {
    const answer = await ask({ prompt, model, effort: 'low', minutes: 8 })
    closeChat(answer.chat)
    asked.push(answer)
    try {
      const value: unknown = JSON.parse(/\{[\s\S]*\}/.exec(answer.text)?.[0] ?? '')
      if (!answer.failed && fits(value)) return { found: value, asked }
    } catch { /* asked again */ }
  }
  throw new Error(`${model} gave nothing that could be read: ${asked.at(-1)!.failed ?? asked.at(-1)!.text.slice(0, 300)}`)
}

export const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
