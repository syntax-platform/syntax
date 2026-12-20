// A course's words and maths as a terminal can show them: "$\frac{1}{2}x^2$" becomes "1/2x²".
import { pieces } from '../parts/core/text.js'
import { bold } from './terminal.js'

const RAISED: Record<string, string> = { ...Object.fromEntries([...'0123456789'].map((d, i) => [d, [...'⁰¹²³⁴⁵⁶⁷⁸⁹'][i]!])), '-': '⁻', '+': '⁺', n: 'ⁿ', x: 'ˣ' }
const LOWERED: Record<string, string> = Object.fromEntries([...'0123456789'].map((d, i) => [d, [...'₀₁₂₃₄₅₆₇₈₉'][i]!]))
const SIGNS: Record<string, string> = {
  times: '×', div: '÷', cdot: '·', pi: 'π', theta: 'θ', alpha: 'α', beta: 'β', lambda: 'λ', Delta: 'Δ', omega: 'ω', le: '≤', leq: '≤', ge: '≥', geq: '≥',
  ne: '≠', neq: '≠', approx: '≈', pm: '±', infty: '∞', to: '→', circ: '°', degree: '°', ldots: '…', dots: '…', quad: ' ', left: '', right: '',
}
const bracketed = (text: string) => (/^[\w.]+$/.test(text) ? text : `(${text})`)
const small = (text: string, from: Record<string, string>, mark: string) =>
  [...text].every(c => from[c]) ? [...text].map(c => from[c]).join('') : `${mark}${bracketed(text)}`

export function maths(latex: string): string {
  let text = latex
  for (let i = 0; i < 4; i++) {
    text = text
      .replace(/\\(?:text|mathrm)\s*\{([^{}]*)\}/g, '$1')
      .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, a: string, b: string) => `${bracketed(a)}/${bracketed(b)}`)
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, (_, a: string) => `√${bracketed(a)}`)
      .replace(/\^\s*\{?\\circ\}?/g, '°')
      .replace(/\^\s*(?:\{([^{}]*)\}|(\w))/g, (_, a?: string, b?: string) => small(a ?? b!, RAISED, '^'))
      .replace(/_\s*(?:\{([^{}]*)\}|(\w))/g, (_, a?: string, b?: string) => small(a ?? b!, LOWERED, '_'))
  }
  return text
    .replace(/\\([a-zA-Z]+)/g, (_, name: string) => SIGNS[name] ?? name)
    .replace(/\\[,;! ]/g, ' ')
    .replace(/[{}\\]/g, '')
    .replace(/-/g, '−')
}

export const rich = (text: string): string =>
  pieces(text).map(({ kind, body }) => (kind === 'maths' ? maths(body) : kind === 'words' ? body : body.split(' ').map(bold).join(' '))).join('')
