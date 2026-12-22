// A whole course laid out on a table: its pages as cards, its four drafts on one slider, an AI's edit to watch.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Check, MousePointer2 } from 'lucide-react'
import { Dialog } from '../../site/ui/dialog'
import { Key } from '../../site/ui/key'
import { CapsuleControl } from '../../site/ui/tabs'
import { Foot } from './Scene'

interface Card { id: string; title: string; line: string; picture: ReactNode; handles: [number, number][] }
type Draft = '1' | '2' | '3' | '4'

const CARDS: Card[] = [
  { id: 'gravity', title: 'Gravity Curve', line: 'Aim an arrow and bend a probe past a star.', handles: [[34, 60]], picture: <><circle cx="80" cy="50" r="15" fill="#f0b52e" /><path d="M20 82Q62 12 140 28" stroke="#7aa2ff" strokeWidth="5" fill="none" strokeLinecap="round" /></> },
  { id: 'weight', title: 'Wave Weight', line: 'Balance two tones on a beam.', handles: [[80, 58]], picture: <><path d="M80 58l-16 28h32z" fill="#e0603f" /><path d="M22 52L138 64" stroke="var(--sx-ink)" strokeWidth="5" strokeLinecap="round" /><rect x="30" y="28" width="22" height="22" rx="6" fill="#2f62ee" /><rect x="108" y="42" width="17" height="17" rx="5" fill="#f0b52e" /></> },
  { id: 'chord', title: 'Match a Chord', line: 'Drag three points to copy the wave.', handles: [[46, 24], [114, 76]], picture: <path d="M12 50C32 12 60 12 80 50S128 88 148 50" stroke="#e0603f" strokeWidth="6" fill="none" strokeLinecap="round" /> },
  { id: 'beam', title: 'Split the Beam', line: 'Slide a prism to pull white light apart.', handles: [[80, 22]], picture: <><path d="M10 60L62 52" stroke="#f0b52e" strokeWidth="5" strokeLinecap="round" /><path d="M98 50L150 34" stroke="#e0603f" strokeWidth="4" strokeLinecap="round" /><path d="M99 55L150 54" stroke="#1fa155" strokeWidth="4" strokeLinecap="round" /><path d="M101 60L150 74" stroke="#2f62ee" strokeWidth="4" strokeLinecap="round" /><path d="M80 22l32 56H48z" fill="#9db4fb" fillOpacity=".45" stroke="#2f62ee" strokeWidth="4" strokeLinejoin="round" /></> },
  { id: 'check', title: 'Final Check', line: 'Light the lamp with two gates.', handles: [[80, 50]], picture: <><circle cx="80" cy="50" r="32" fill="none" stroke="var(--sx-tint-3)" strokeWidth="9" /><path d="M80 18A32 32 0 1 1 50 62" fill="none" stroke="#1fa155" strokeWidth="9" strokeLinecap="round" /></> },
]
const EDITS: { id: string; doing: string; change: Partial<Card> }[] = [
  { id: 'gravity', doing: 'Shorter title', change: { title: 'Orbit and Pull' } },
  { id: 'chord', doing: 'Clearer line', change: { line: 'Drag the points until both waves meet.' } },
  { id: 'beam', doing: 'Warmer hook', change: { line: 'Find every colour hiding in white light.' } },
]
const DRAFTS: Record<Draft, string> = { 1: 'Outline', 2: 'Pictures', 3: 'Things to Move', 4: 'Hints' }

export function Tabletop() {
  const [cards, setCards] = useState(CARDS)
  const [picked, setPicked] = useState(CARDS[0]!.id)
  const [draft, setDraft] = useState<Draft>('4')
  const [edit, setEdit] = useState<number | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [published, setPublished] = useState(false)
  const dragged = useRef<string | null>(null)
  const row = useRef<HTMLOListElement>(null)
  const at = cards.findIndex(card => card.id === picked)
  const card = cards[at]!
  const doing = edit === null ? undefined : EDITS[edit]

  useEffect(() => {
    if (edit === null) return
    const step = EDITS[edit]
    const timer = window.setTimeout(() => {
      if (!step) return setEdit(null)
      setCards(now => now.map(item => (item.id === step.id ? { ...item, ...step.change } : item)))
      setPicked(step.id)
      setEdit(edit + 1)
    }, step ? 1100 : 0)
    return () => window.clearTimeout(timer)
  }, [edit])
  useEffect(() => {
    if (!doing || !row.current) return
    const target = row.current.querySelector<HTMLElement>(`[data-card="${doing.id}"]`)
    if (target) row.current.scrollTo({ left: target.offsetLeft - 24, behavior: 'smooth' })
  }, [doing])

  const move = (id: string, to: number) => setCards(now => {
    const rest = now.filter(item => item.id !== id)
    rest.splice(Math.max(0, Math.min(rest.length, to)), 0, now.find(item => item.id === id)!)
    return rest
  })
  const rewrite = (change: Partial<Card>) => setCards(now => now.map(item => (item.id === picked ? { ...item, ...change } : item)))

  return (
    <>
      <ol ref={row} className="sx-study-table" data-draft={draft}>
        {cards.map((item, i) => (
          <li key={item.id} data-card={item.id} data-picked={item.id === picked || undefined} draggable
            onDragStart={event => { dragged.current = item.id; event.dataTransfer.effectAllowed = 'move' }}
            onDragOver={event => event.preventDefault()}
            onDrop={event => { event.preventDefault(); if (dragged.current) move(dragged.current, i); dragged.current = null }}>
            <button type="button" aria-pressed={item.id === picked} onClick={() => setPicked(item.id)}>
              <svg viewBox="0 0 160 100" aria-hidden="true">
                {draft === '1' ? <path d="M14 14h132v72H14zM14 86L146 14" fill="none" stroke="var(--sx-tile-line)" strokeWidth="3" strokeDasharray="7 7" /> : item.picture}
                {draft >= '3' ? item.handles.map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" fill="#fff" stroke="var(--sx-key-face)" strokeWidth="4" />) : null}
              </svg>
              <b>{item.title}</b>
              <span>{item.line}</span>
              <small data-shown={draft === '4' || undefined}><Check aria-hidden="true" size={14} strokeWidth={3} />Has a Hint</small>
            </button>
            {doing?.id === item.id ? <div className="sx-study-visitor"><MousePointer2 aria-hidden="true" size={20} fill="currentColor" /><span>{doing.doing}</span></div> : null}
          </li>
        ))}
      </ol>
      <div className="sx-study-words">
        <label><span>Page {at + 1} Title</span><input value={card.title} maxLength={40} onChange={event => rewrite({ title: event.target.value })} /></label>
        <label><span>What It Asks</span><input value={card.line} maxLength={90} onChange={event => rewrite({ line: event.target.value })} /></label>
        <div role="group" aria-label={`Move ${card.title}`}>
          <button type="button" aria-label="Earlier" disabled={at === 0} onClick={() => move(picked, at - 1)}><ArrowLeft aria-hidden="true" size={18} /></button>
          <button type="button" aria-label="Later" disabled={at === cards.length - 1} onClick={() => move(picked, at + 1)}><ArrowRight aria-hidden="true" size={18} /></button>
        </div>
      </div>
      <Foot say={doing ? `The AI is on "${cards.find(item => item.id === doing.id)?.title}".` : published ? 'Handed over. In a real course, learners would have it now.' : 'Pick a page to change its words, drag it to a new place, or slide back through the drafts.'} done={published && !doing}>
        <CapsuleControl<Draft> ariaLabel="Draft" size="small" value={draft} onChange={setDraft} choices={(Object.keys(DRAFTS) as Draft[]).map(value => ({ value, label: DRAFTS[value] }))} />
        <Key size="small" width="words" tone="quiet" waiting={edit !== null} onClick={() => {
          if (edit !== null) return
          setCards(CARDS)
          setEdit(0)
        }}>Watch an AI Edit</Key>
        <Key size="small" width="words" onClick={() => (published ? setPublished(false) : setPublishing(true))}>{published ? 'Take It Back' : 'Publish'}</Key>
      </Foot>
      <Dialog open={publishing} title="Publish Waves and Light" onClose={() => setPublishing(false)} testId="study-publish">
        <p className="sx-study-publish">{cards.length} pages, with everything from the {DRAFTS[draft]} draft. This is a study, so nothing leaves this page.</p>
        <Key width="full" onClick={() => { setPublishing(false); setPublished(true) }}>Publish</Key>
      </Dialog>
    </>
  )
}
