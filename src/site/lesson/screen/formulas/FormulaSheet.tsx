// The formulas and the plans of a course that is built round problems, at the side on a computer and from below on a phone.
// The question and what is typed stay where they are under it.
import { memo, useState, type ReactNode } from 'react'
import type { FormulaName, FormulaSheet as Sheets } from '@syntax-platform/course'
import { Sheet } from '../../../ui/sheet'
import { CapsuleControl } from '../../../ui/tabs'
import { Rich } from '../../parts/core/Rich'
import './formulas.css'

const Dot = ({ at: [x, y], of = 'given' }: { at: readonly [number, number]; of?: 'given' | 'found' | 'other' }) => <circle cx={x} cy={y} r="5" data-of={of} />

/** Each is drawn in the colours it has on a graph: blue is given, teal is found, orange is what it is about. */
const FORMULAS: Record<FormulaName, { name: string; latex: string; drawing: ReactNode }> = {
  midpoint: {
    name: 'Midpoint', latex: 'M = \\left(\\dfrac{x_1 + x_2}{2},\\ \\dfrac{y_1 + y_2}{2}\\right)',
    drawing: <><path d="M16 56 80 16" /><path d="m30 41 5 8M61 23l5 8" /><Dot at={[16, 56]} /><Dot at={[80, 16]} /><Dot at={[48, 36]} of="found" /></>,
  },
  slope: {
    name: 'Slope', latex: 'm = \\dfrac{y_2 - y_1}{x_2 - x_1}',
    drawing: <><path data-of="other" data-dotted="" d="M18 56h60V16" /><path d="M18 56 78 16" /><Dot at={[18, 56]} /><Dot at={[78, 16]} /></>,
  },
  line: {
    name: 'Equation of a Line', latex: 'y = mx + b',
    drawing: <><path data-of="axis" d="M32 8v56M12 52h72" /><path d="M14 47 82 13" /><Dot at={[32, 38]} of="other" /></>,
  },
  parallel: { name: 'Parallel Lines', latex: 'm_1 = m_2', drawing: <><path d="M12 46 66 12" /><path data-of="found" d="M30 60 84 26" /></> },
  perpendicular: {
    name: 'Lines at 90°', latex: 'm_1 \\times m_2 = -1',
    drawing: <><path d="M14 52 82 24" /><path data-of="found" d="M36 10 59 66" /><path data-of="other" d="m54 35.600 3.400 8.300-8.300 3.400" /></>,
  },
  meet: {
    name: 'Where Two Lines Meet', latex: 'm_1x + b_1 = m_2x + b_2',
    drawing: <><path d="M12 56 80 14" /><path data-of="found" d="M16 18 84 50" /><Dot at={[44, 36]} of="other" /></>,
  },
  length: {
    name: 'Length', latex: 'd = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}',
    drawing: <><path data-of="axis" data-dotted="" d="M18 56h60V16" /><path data-of="found" d="M18 56 78 16" /><Dot at={[18, 56]} /><Dot at={[78, 16]} /></>,
  },
  circle: {
    name: 'Circle Around the Origin', latex: 'x^2 + y^2 = r^2',
    drawing: <><path data-of="axis" d="M48 6v60M14 36h68" /><circle cx="48" cy="36" r="22" data-of="ring" /><path data-of="other" d="M48 36 64 21" /><Dot at={[64, 21]} /></>,
  },
}

function Formulas({ names, title }: { names: readonly FormulaName[]; title?: string }) {
  if (!names.length) return null
  return (
    <>
      {title ? <h3 className="sx-formulas-part">{title}</h3> : null}
      <ul className="sx-formulas-list">
        {names.map(name => (
          <li key={name} className="sx-formula">
            <svg viewBox="0 0 96 72" aria-hidden="true">{FORMULAS[name].drawing}</svg>
            <h4>{FORMULAS[name].name}</h4>
            <div><Rich text={`$${FORMULAS[name].latex}$`} /></div>
          </li>
        ))}
      </ul>
    </>
  )
}

const TABS = [{ value: 'formulas', label: 'Formulas' }, { value: 'plans', label: 'Plans' }] as const

/** What stands on it, for whatever holds it. */
export function FormulaCards({ sheet }: { sheet: Sheets }) {
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('formulas')
  const { here, others, plans } = sheet
  return (
    <div className="sx-formulas">
      <CapsuleControl ariaLabel="Formulas or plans" value={tab} onChange={setTab} choices={TABS} />
      {tab === 'formulas' ? (
        <>
          <Formulas names={here} title={others.length ? 'This Lesson' : undefined} />
          <Formulas names={others} title={here.length ? 'The Rest of the Course' : undefined} />
        </>
      ) : plans.map(({ lesson, lines }, i) => (
        <section key={i} className="sx-formulas-plan">
          {plans[i - 1]?.lesson === lesson ? null : <h3 className="sx-formulas-part">{lesson}</h3>}
          <ol>{lines.map((line, k) => <li key={k}><b aria-hidden="true">{k + 1}</b><span><Rich text={line} /></span></li>)}</ol>
        </section>
      ))}
    </div>
  )
}

export const FormulaSheet = memo(function FormulaSheet({ sheet, open, onClose }: { sheet: Sheets; open: boolean; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} title="Formulas" aside testId="lesson-formulas-sheet"><FormulaCards sheet={sheet} /></Sheet>
})
