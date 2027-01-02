import type { MouseEvent } from 'react'
import { setLabEnabled } from '../../core/labs'
import { DRAWINGS } from '../../course/pages'
import { findSavedCourse, saveCourse } from '../../courses/saved'
import { courseColorVars } from '../../home/HomeDecor'
import '../../pixelCards/lessonTile.css'
import { PressFace, PressName } from '../../ui/key'
import { CATALOGUE, SHELVES, type Card } from './catalogue'
import './catalogue.css'

/** Made from the pages themselves by scripts/catalogue-pictures.mjs, so a shelf of them opens at once on a phone. */
const pictures = import.meta.glob<string>('./pictures/*.webp', { eager: true, import: 'default' })
const pictureOf = (kind: string, theme: 'light' | 'dark') => pictures[`./pictures/${kind}.${theme}.webp`]

function TypeCard({ card, onNavigate }: { card: Card; onNavigate: (path: string) => void }) {
  const href = `/course/${CATALOGUE.id}/lesson/${card.kind}`
  const open = (event: MouseEvent) => {
    const lab = DRAWINGS[card.kind]?.lab
    if (lab) setLabEnabled(lab, true)
    // Saved again only after a page of it changed: each save goes to the account.
    if (JSON.stringify(findSavedCourse(CATALOGUE.id)?.doc) !== JSON.stringify(CATALOGUE)) saveCourse({ id: CATALOGUE.id, name: CATALOGUE.name, doc: CATALOGUE })
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(href)
  }
  return (
    <PressFace className="sx-lesson-tile sx-catalogue-card" href={href} style={courseColorVars(card.hue)} data-testid={`catalogue-${card.kind}`} onClick={open}>
      <span className="sx-lesson-tile-window" aria-hidden="true">
        {(['light', 'dark'] as const).map(theme => <img key={theme} data-theme-only={theme} src={pictureOf(card.kind, theme)} alt="" width={720} height={540} loading="lazy" decoding="async" draggable={false} />)}
      </span>
      <span className="sx-lesson-tile-words">
        <span className="sx-lesson-tile-name"><PressName>{card.name}</PressName></span>
        <span className="sx-catalogue-tags">{card.tags.map(tag => <span key={tag}>{tag}</span>)}</span>
      </span>
    </PressFace>
  )
}

export function CataloguePage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <main className="sx-catalogue" data-testid="page-catalogue">
      <h1>Catalogue</h1>
      {SHELVES.map(({ id, name, cards }) => (
        <section key={id} aria-labelledby={`catalogue-${id}`}>
          <h2 id={`catalogue-${id}`}>{name}</h2>
          <div className="sx-catalogue-cards">{cards.map(card => <TypeCard key={card.kind} card={card} onNavigate={onNavigate} />)}</div>
        </section>
      ))}
    </main>
  )
}
