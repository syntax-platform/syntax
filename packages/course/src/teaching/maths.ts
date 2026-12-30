// Mathematics. Its notation is what stands between $ signs: a learner new to a symbol has it explained before a question
// writes it.
import { registerSubject, type Notation, type Tier } from './subject.js'
import type { Level } from '../level.js'

const NOTATION: Notation = {
  marked: /\$\$([\s\S]+?)\$\$|\$([^$\n]+)\$/g,
  fields: new Set(),
  terms: [
    { name: 'exponents', find: /\^/, tier: 'basic', says: /\b(?:exponents?|powers?|squared|cubed)\b/i },
    { name: 'square roots', find: /\\sqrt|√/, tier: 'basic', says: /\bsquare roots?\b/i },
    { name: 'function notation', find: /\b[fgh]\s*\(\s*[a-z]\s*\)/, tier: 'basic', says: /\bfunction notation\b|\bf of x\b/i },
    { name: 'absolute value', find: /\|[^|]+\|/, tier: 'basic', says: /\babsolute value\b/i },
    { name: 'inequalities', find: /\\le|\\ge|≤|≥/, tier: 'basic', says: /\b(?:less|greater) than or equal\b|\binequalit/i },
    { name: 'sine, cosine and tangent', find: /\\(?:sin|cos|tan)\b|\b(?:sin|cos|tan)\s*\(/, tier: 'later', says: /\b(?:sine|cosine|tangent)\b/i },
    { name: 'logarithms', find: /\\log|\\ln|\blog\s*\(/, tier: 'later', says: /\blogarithms?\b/i },
    { name: 'sums with Σ', find: /\\sum|Σ/, tier: 'later', says: /\bsigma\b|\bsummation\b/i },
    { name: 'integrals', find: /\\int\b|∫/, tier: 'later', says: /\bintegrals?\b/i },
    { name: 'derivatives', find: /\\frac\{d|\b[fgh]'\s*\(|\\prime/, tier: 'later', says: /\bderivatives?\b/i },
    { name: 'factorials', find: /\d!|\)!/, tier: 'later', says: /\bfactorials?\b/i },
  ],
}
/** Exponents, roots and function notation are high school's own; the rest waits for a course past it. */
const ASSUMES: Record<Level, readonly Tier[]> = {
  elementary: [], 'middle-school': [], beginner: [], 'high-school': ['basic'], intermediate: ['basic'],
  university: ['basic', 'later'], advanced: ['basic', 'later'], professional: ['basic', 'later'],
}

export const maths = registerSubject({
  key: 'maths',
  pages: [['keypad', 'calculate a number or expression'], ['plot', 'move a line or a point'], ['build-from-tiles'], ['choose-one', 'choose a model or spot an error']],
  firstTry: 'a small question about a case they know, worked with plain numbers before any symbol or name',
  ending: 'a fresh problem of the kind the course built up to, in a new setting, with no worked steps on screen: the learner sets it up (build-from-tiles or plot), works it out (keypad), and decides what the answer means (choose-one). Feedback on each step names the mistake that gives that answer.',
  special: ['asymptote', 'coefficient', 'constant term', 'denominator', 'derivative', 'discriminant', 'domain', 'factorise', 'factorize', 'hypotenuse', 'integral', 'integer', 'inverse', 'irrational', 'linear', 'logarithm', 'numerator', 'parabola', 'perpendicular', 'polynomial', 'quadratic', 'quotient', 'radian', 'radical', 'range', 'reciprocal', 'scalar', 'standard deviation', 'theorem', 'trinomial', 'vector', 'vertex', 'vertices', 'y-intercept', 'x-intercept'],
  known: level => (level === 'professional' || level === 'advanced' || level === 'university' ? ['asymptote', 'coefficient', 'constant term', 'denominator', 'derivative', 'discriminant', 'domain', 'factorise', 'factorize', 'hypotenuse', 'integral', 'integer', 'inverse', 'irrational', 'linear', 'logarithm', 'numerator', 'parabola', 'perpendicular', 'polynomial', 'quadratic', 'quotient', 'radian', 'radical', 'range', 'reciprocal', 'scalar', 'standard deviation', 'theorem', 'trinomial', 'vector', 'vertex', 'vertices', 'y-intercept', 'x-intercept'] : level === 'high-school' || level === 'intermediate' ? ['coefficient', 'denominator', 'domain', 'factorise', 'factorize', 'hypotenuse', 'integer', 'linear', 'numerator', 'perpendicular', 'quadratic', 'quotient', 'range', 'reciprocal', 'x-intercept', 'y-intercept'] : []),
  notation: () => NOTATION,
  assumes: level => ASSUMES[level],
})
