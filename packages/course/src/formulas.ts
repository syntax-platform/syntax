// What the problems of a course use, for its formula sheet. Nobody writes the sheet: the lines of every plan say what they
// find, and the plans themselves are what open notes need.
import type { PageDoc } from './doc.js'
import type { Step } from './solving/given.js'

/** In the order a course book has them. */
export const FORMULAS = ['midpoint', 'slope', 'line', 'parallel', 'perpendicular', 'meet', 'length', 'circle'] as const
export type FormulaName = (typeof FORMULAS)[number]
/** The lines of a plan, and the lesson that shows it. */
export interface SheetPlan { lesson: string; lines: string[]; here: boolean }
/** `here` are the formulas that the open lesson uses. */
export interface FormulaSheet { here: FormulaName[]; others: FormulaName[]; plans: SheetPlan[] }

interface SheetLesson { id: string; name: string; pages?: readonly Pick<PageDoc, 'kind' | 'input'>[] }
type Plan = Partial<Step>[]
const plansIn = (lesson: SheetLesson): Plan[] => (lesson.pages ?? []).flatMap(({ kind, input }) => {
  const plan = kind === 'problem' ? (input as { plan?: unknown } | undefined)?.plan : null
  return Array.isArray(plan) ? [plan as Plan] : []
})
const facts = (step: Partial<Step>) => (step.choose ?? []).map(choice => choice.if).join(' ')
const uses = (plan: Plan, name: FormulaName) => plan.some(step => step[name as keyof Step] !== undefined || (name === 'parallel' && /\bparallel\b/i.test(facts(step))) || (name === 'meet' && /\bmeets\b/.test(facts(step))) || (name === 'perpendicular' && /\bperpendicular\b/i.test(facts(step))))

/** The sheet of a course as it is seen from one of its lessons, or null where it has no problems. */
export function sheetOf(lessons: readonly SheetLesson[], open: string): FormulaSheet | null {
  const all = lessons.map(lesson => ({ lesson, plans: plansIn(lesson) })).filter(({ plans }) => plans.length)
  if (!all.length) return null
  const used = (plans: Plan[]) => FORMULAS.filter(name => plans.some(plan => uses(plan, name)))
  const here = used(all.find(({ lesson }) => lesson.id === open)?.plans ?? [])
  const told = new Set<string>()
  const plans = [...all].sort((a, b) => Number(b.lesson.id === open) - Number(a.lesson.id === open)).flatMap(({ lesson, plans }) => plans.flatMap((plan): SheetPlan[] => {
    const lines = plan.flatMap(step => step.do ?? [])
    // The same plan with other letters is the same plan.
    const key = lines.join('\n').replace(/\b[A-Z]{1,6}\b/g, 'A')
    if (!lines.length || told.has(key)) return []
    told.add(key)
    return [{ lesson: lesson.name, lines, here: lesson.id === open }]
  }))
  return { here, others: used(all.flatMap(({ plans }) => plans)).filter(name => !here.includes(name)), plans }
}
