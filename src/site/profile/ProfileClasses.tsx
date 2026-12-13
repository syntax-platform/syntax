// TRIAL, never merged: the Classes tab of Profile. Every school, person and class is a placeholder, as in
// plan/design/classes.html, and the choices last until the page is reloaded. Opening a class, and Syntax
// Create, are pretended.
import { useState, type CSSProperties, type ReactNode } from 'react'
import { Check, ChevronDown, Plus, RefreshCw } from 'lucide-react'
import { Island } from '../ui/island'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'

type Art = 'math' | 'english' | 'science' | 'history' | 'art'
interface Klass { id: string; subject: string; art: Art; teacher: string; maker: string; official?: boolean; update?: string; due?: string }

// Drawings of our own, one per subject.
const ART: Record<Art, ReactNode> = {
  math: <><circle cx="58" cy="46" r="30" opacity=".35" /><path d="M14 46h92M58 8v78" opacity=".35" /><path d="M14 46c10-26 20-26 30 0s20 26 30 0 20-26 30 0" /><circle cx="84" cy="25" r="5" fill="currentColor" /></>,
  english: <><path d="M60 24c-12-8-28-9-42-5v58c14-4 30-3 42 5 12-8 28-9 42-5V19c-14-4-30-3-42 5z" /><path d="M60 24v58" /><path d="M28 36h20M28 48h20M72 36h20M72 48h14" opacity=".5" /></>,
  science: <><path d="M50 10h20M54 10v26L32 80h56L66 36V10" /><path d="M41 62h38" opacity=".5" /><circle cx="56" cy="70" r="3.5" fill="currentColor" /><circle cx="92" cy="22" r="6" opacity=".45" /></>,
  history: <><path d="M22 34l38-20 38 20z" /><path d="M28 40v34M46 40v34M74 40v34M92 40v34" /><path d="M18 82h84M24 34h72" opacity=".55" /></>,
  art: <><path d="M60 12c-26 0-44 16-44 34 0 16 14 28 30 28 8 0 8-8 4-12s0-10 8-10h12c14 0 24-8 24-18 0-12-14-22-34-22z" /><circle cx="40" cy="38" r="5" fill="currentColor" /><circle cx="78" cy="32" r="5" fill="currentColor" /></>,
}
const CLASSES: Klass[] = [
  { id: 'a', subject: 'Math', art: 'math', teacher: 'Teacher A', maker: 'Maker One', update: '1 new assignment, due Wednesday', due: 'Friday' },
  { id: 'b', subject: 'Math', art: 'math', teacher: 'Teacher B', maker: 'Teacher B', official: true },
  { id: 'c', subject: 'English', art: 'english', teacher: 'Teacher C', maker: 'Maker Two', official: true },
  { id: 'd', subject: 'Science', art: 'science', teacher: 'Teacher D', maker: 'Maker One', due: 'Thursday' },
  { id: 'e', subject: 'History', art: 'history', teacher: 'Teacher E', maker: 'Teacher E', official: true },
  { id: 'f', subject: 'Art', art: 'art', teacher: 'Teacher F', maker: 'Maker One' },
]
const PAST: Klass[] = [
  { id: 'p1', subject: 'Math', art: 'math', teacher: 'Teacher G', maker: 'Teacher G', official: true },
  { id: 'p2', subject: 'Science', art: 'science', teacher: 'Teacher H', maker: 'Maker Two' },
]
const SCHOOL = 'Example Academy'
const GRADES = [9, 10, 11, 12]
const tint = (art: Art) => ({ '--pc-face': `var(--pc-${art})`, '--pc-ink': `var(--pc-${art}-ink)` }) as CSSProperties
const count = (n: number) => `${n} ${n === 1 ? 'Class' : 'Classes'}`
const madeBy = (c: Klass) => `Made by ${c.maker === c.teacher ? 'this teacher' : c.maker}${c.official ? '' : ', unofficial'}`

function Picture({ art }: { art: Art }) {
  return (
    <span className="sx-pc-picture" style={tint(art)} aria-hidden="true">
      <svg viewBox="0 0 120 90" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">{ART[art]}</svg>
    </span>
  )
}

const SEAL = (() => {
  const at = (i: number) => [12 + 8.6 * Math.cos((i / 8) * 2 * Math.PI), 12 + 8.6 * Math.sin((i / 8) * 2 * Math.PI)].map(x => x.toFixed(2)).join(' ')
  return `M${at(0)}${[1, 2, 3, 4, 5, 6, 7, 8].map(i => `A3.7 3.7 0 0 1 ${at(i)}`).join('')}Z`
})()
function Seal() {
  return (
    <span className="sx-pc-seal" role="img" aria-label="Official" title="Official">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SEAL} fill="currentColor" /><path d="m8.2 12.2 2.6 2.6 5-5.4" fill="none" stroke="var(--sx-bg)" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  )
}

/** Adds, changes and leaves classes. Signed out it works the same: classes never need an account. */
export function ProfileClasses({ onNotice, startEmpty = false }: { onNotice?: (message: string) => void; startEmpty?: boolean }) {
  const [grade, setGrade] = useState<number | null>(startEmpty ? null : 9)
  // Ticks are kept for each grade, so touching the wrong one loses nothing.
  const [picks, setPicks] = useState<Record<number, string[]>>(startEmpty ? {} : { 9: ['a', 'c', 'd'] })
  const [updated, setUpdated] = useState<readonly string[]>([])
  const [updating, setUpdating] = useState<readonly string[]>([])
  const [pastOpen, setPastOpen] = useState(false)
  const [sheet, setSheet] = useState(false)
  const mine = grade === null ? [] : CLASSES.filter(c => picks[grade]?.includes(c.id))
  const waiting = mine.filter(c => c.update && !updated.includes(c.id))
  const pretend = (what: string) => onNotice?.(`${what} is pretended in this trial`)

  // The key goes away when the update lands, so a keyboard is put on the class itself.
  const update = (id: string, row: HTMLButtonElement | null) => {
    setUpdating(before => [...before, id])
    window.setTimeout(() => {
      const held = row?.closest('li')?.contains(document.activeElement)
      setUpdating(before => before.filter(x => x !== id))
      setUpdated(before => [...before, id])
      if (held) row?.focus()
      onNotice?.('Updated. Your progress is kept.')
    }, 1000)
  }

  return (
    <div className="sx-pt-stack" data-testid="profile-classes">
      {mine.length === 0 ? (
        <Island as="section" className="sx-pc-empty" aria-labelledby="profile-classes-heading">
          <span className="sx-pc-empty-art" aria-hidden="true"><Picture art="math" /><Picture art="science" /><Picture art="english" /></span>
          <h2 id="profile-classes-heading" className="sx-pt-title">Add Your Classes</h2>
          <p className="sx-pt-lead">Find your school, pick your grade and choose your teachers. No account needed.</p>
          <Key width="words" onClick={() => setSheet(true)}>Add Your Classes</Key>
        </Island>
      ) : (
        <Island as="section" aria-labelledby="profile-classes-heading">
          <div className="sx-pt-head">
            <div>
              <h2 id="profile-classes-heading" className="sx-pt-title">Your Classes</h2>
              <p className="sx-pt-lead">{SCHOOL}, Grade {grade}</p>
            </div>
            <div className="sx-pt-keys">
              <Key size="small" width="words" tone="quiet" onClick={() => setSheet(true)}>Add or Change</Key>
            </div>
          </div>
          <ul className="sx-pc-rows">
            {mine.map(c => {
              const busy = updating.includes(c.id)
              const fresh = waiting.includes(c)
              return (
                <li key={c.id} className="sx-pc-row" data-fresh={fresh || undefined}>
                  <button type="button" className="sx-pc-open" onClick={() => pretend('Opening a class')}>
                    <Picture art={c.art} />
                    <span className="sx-pc-words">
                      <span className="sx-pc-name">{c.subject}{c.official && <Seal />}</span>
                      <span className="sx-pc-meta is-ink">{c.teacher}</span>
                      <span className="sx-pc-meta">{madeBy(c)}</span>
                    </span>
                  </button>
                  <span className="sx-pc-side">
                    <span className="sx-pc-meta">{fresh ? c.update : c.due ? `Next due ${c.due}` : 'Nothing due'}</span>
                    {fresh && (
                      <Key size="small" width="words" aria-label={busy ? `Updating ${c.subject}` : `Update ${c.subject}`} aria-disabled={busy || undefined} onClick={event => !busy && update(c.id, event.currentTarget.closest('li')?.querySelector('button') ?? null)}>
                        <RefreshCw strokeWidth={2.2} aria-hidden="true" />{busy ? 'Updating' : 'Update'}
                      </Key>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="sx-pt-foot">To leave a class, press Add or Change and take it away. Your progress is kept.</p>
        </Island>
      )}

      <Island as="section" aria-labelledby="profile-made-heading">
        <div className="sx-pt-head">
          <div>
            <h2 id="profile-made-heading" className="sx-pt-title">Made by You</h2>
            <p className="sx-pt-lead">For a club, a study group, or a school that is not here yet. Your AI makes it with you.</p>
          </div>
          <div className="sx-pt-keys">
            <Key size="small" width="words" tone="quiet" onClick={() => pretend('Syntax Create')}><Plus strokeWidth={2.2} aria-hidden="true" />Make a Class</Key>
          </div>
        </div>
      </Island>

      {!startEmpty && (
        <Island as="section" aria-labelledby="profile-past-heading">
          <button type="button" className="sx-pt-fold" aria-expanded={pastOpen} onClick={() => setPastOpen(open => !open)}>
            <span id="profile-past-heading" className="sx-pt-title">Past Classes</span>
            <span className="sx-pc-meta">2025 to 2026, school year over</span>
            <ChevronDown size={20} strokeWidth={2.2} aria-hidden="true" />
          </button>
          {pastOpen && (
            <ul className="sx-pc-rows">
              {PAST.map(c => (
                <li key={c.id} className="sx-pc-row">
                  <button type="button" className="sx-pc-open" onClick={() => pretend('Opening a class')}>
                    <Picture art={c.art} />
                    <span className="sx-pc-words">
                      <span className="sx-pc-name">{c.subject}{c.official && <Seal />}</span>
                      <span className="sx-pc-meta">{c.teacher}, Grade 8. Everything you did is kept.</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Island>
      )}

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Your Grade and Teachers" testId="profile-change-classes">
        <ChangeClasses
          grade={grade}
          picks={picks}
          onSave={(nextGrade, nextPicks) => {
            const n = nextPicks[nextGrade]?.length ?? 0
            setGrade(nextGrade)
            setPicks(nextPicks)
            setSheet(false)
            onNotice?.(n === 0 ? 'You left your classes. Your progress is kept.' : 'Your classes are saved')
          }}
        />
      </Sheet>
    </div>
  )
}

/** One page for your own school: your grade, and its teachers already ticked. */
function ChangeClasses({ grade: startGrade, picks: startPicks, onSave }: {
  grade: number | null
  picks: Record<number, string[]>
  onSave: (grade: number, picks: Record<number, string[]>) => void
}) {
  const [grade, setGrade] = useState(startGrade)
  const [picks, setPicks] = useState(startPicks)
  const chosen = (grade !== null && picks[grade]) || []
  const toggle = (id: string) => {
    if (grade === null) return
    setPicks(before => {
      const now = before[grade] ?? []
      return { ...before, [grade]: now.includes(id) ? now.filter(x => x !== id) : [...now, id] }
    })
  }
  const leaving = chosen.length === 0 && grade === startGrade && (startPicks[grade ?? 0]?.length ?? 0) > 0
  return (
      <div className="sx-pc-change">
        <p className="sx-pt-lead">{SCHOOL}. Tap to add a class. Tap again to take it away.</p>
        <div className="sx-pc-grades" role="group" aria-label="Your Grade">
          {GRADES.map(g => (
            <button key={g} type="button" className="sx-key-tile sx-pc-grade" data-look={grade === g ? 'picked' : undefined} aria-pressed={grade === g} aria-label={`Grade ${g}`} onClick={() => setGrade(g)}>
              <small>Grade</small>{g}
            </button>
          ))}
        </div>
        {grade === null ? <p className="sx-pt-foot">Pick your grade to see its teachers.</p> : (
          <ul className="sx-pc-teachers">
            {CLASSES.map(c => {
              const on = chosen.includes(c.id)
              return (
                <li key={c.id}>
                  <button type="button" className="sx-key-tile sx-pc-teacher" data-look={on ? 'picked' : undefined} aria-pressed={on} onClick={() => toggle(c.id)}>
                    <Picture art={c.art} />
                    <span className="sx-pc-words">
                      <span className="sx-pc-name">{c.teacher}{c.official && <Seal />}</span>
                      <span className="sx-pc-meta is-ink">{c.subject}</span>
                      <span className="sx-pc-meta">{madeBy(c)}</span>
                    </span>
                    {on && <span className="sx-pc-tick" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="sx-pc-save">
          <Key width="full" tone={leaving ? 'danger' : 'ink'} disabled={!leaving && chosen.length === 0} onClick={() => grade !== null && onSave(grade, picks)}>
            {leaving ? `Leave ${SCHOOL}` : chosen.length ? `Save ${count(chosen.length)}` : 'Pick Your Teachers'}
          </Key>
        </div>
      </div>
  )
}
