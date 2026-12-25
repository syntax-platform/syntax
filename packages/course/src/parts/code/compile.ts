// Reads the learner's program before it runs. It takes the types out of TypeScript, keeping every line where it
// was, and finds the line where the code stops making sense, which the browser does not say.
import { transform } from 'sucrase'
import type { RunLanguage, Stopped } from './run.js'

export function compile(language: Exclude<RunLanguage, 'python' | 'html'>, source: string): { ok: true; js: string } | { ok: false; stopped: Stopped } {
  try {
    const { code } = transform(source, { transforms: language === 'typescript' ? ['typescript'] : [], disableESTransforms: true })
    return { ok: true, js: code }
  } catch (error) {
    const message = String((error as Error).message)
    const at = /\((\d+):\d+\)\s*$/.exec(message)
    // Something left open is only noticed at the end. Point at the last line that has code on it.
    const last = source.trimEnd().split('\n').length
    const line = at ? Math.min(Number(at[1]), last) : null
    return { ok: false, stopped: { name: 'SyntaxError', message: message.replace(/^Error transforming [^:]+: /, '').replace(/\s*\(\d+:\d+\)\s*$/, ''), line, atEnd: !!at && Number(at[1]) >= last } }
  }
}
