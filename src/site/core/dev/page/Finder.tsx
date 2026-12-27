import { useState } from 'react'
import { SearchBox } from '../../../ui/searchBox'
import { Sheet } from '../../../ui/sheet'
import { onceHistoryIsStill } from '../../../ui/sheet/pileHost'
import { DEV_STATES } from '../devStates'
import { useDevCourses } from './Courses'
import { DEV_PLACES } from './devPlace'
import { DEV_PAGES, finds, useDev } from './devParts'
import { WELCOMES } from './devWelcome'
import { CHOICES } from './Setup'
import { useOpenState } from './States'

const EACH = 6
/** Ready to write in as it opens. */
const box = { get current() { return document.querySelector<HTMLInputElement>('.dv-finder input') } }

interface Found { key: string; name: string; meta?: string; press: () => void }

/** One box that finds anything on the Dev page: write, and Enter opens the first. */
export default function Finder({ onClose }: { onClose: () => void }) {
  const { go } = useDev()
  const openState = useOpenState()
  const { groups } = useDevCourses()
  const [open, setOpen] = useState(true)
  const [words, setWords] = useState('')
  const found = finds(words)

  // The window's own step in the history goes back first, or it would take the new address with it.
  const press = (act: () => void) => () => {
    setOpen(false)
    window.setTimeout(() => onceHistoryIsStill(() => { onClose(); act() }), 60)
  }
  const all: { name: string; items: Found[] }[] = [
    { name: 'Places', items: DEV_PLACES.map(({ value, label, path }) => ({ key: value, name: label, press: () => go(path) })) },
    { name: 'States', items: [
      ...WELCOMES.map(item => ({ key: item.id, name: item.label, meta: 'Welcome', press: item.play })),
      ...DEV_STATES.map(state => ({ key: state.id, name: state.label, meta: state.group, press: () => void openState(state.id) })),
    ] },
    { name: 'Setup', items: CHOICES.flatMap(group => group.all.map(({ id, title }) => ({ key: id, name: title, meta: group.name, press: () => go(`/dev/setup/${id}`) }))) },
    { name: 'Courses', items: groups.flatMap(group => group.courses.map(course => ({ key: course.id, name: course.name, meta: group.name, press: () => go(`/dev/courses/${encodeURIComponent(course.id)}`) }))) },
    { name: 'Pages', items: DEV_PAGES.map(({ path, name, about }) => ({ key: path, name, meta: about, press: () => go(path) })) },
  ]
  const shown = all.map(({ name, items }) => ({ name, items: items.filter(item => found(`${name} ${item.meta ?? ''} ${item.name} ${item.key}`)).slice(0, EACH) })).filter(({ name, items }) => items.length > 0 && (words || name === 'Places' || name === 'Pages'))

  return (
    <Sheet open={open} onClose={() => { setOpen(false); window.setTimeout(onClose, 400) }} title="Search" testId="dev-finder" initialFocusRef={box}>
      <form
        className="dv-finder"
        onSubmit={event => { event.preventDefault(); event.currentTarget.querySelector<HTMLElement>('.dv-found')?.click() }}
        onKeyDown={event => {
          const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
          if (!by) return
          const stops = [...event.currentTarget.querySelectorAll<HTMLElement>('input, .dv-found')]
          event.preventDefault()
          stops[stops.indexOf(document.activeElement as HTMLElement) + by]?.focus()
        }}
      >
        <SearchBox value={words} onChange={setWords} label="State, Setting, Course or Page" testId="dev-finder-box" />
        <div className="dv-founds">
          {shown.map(({ name, items }) => (
            <section key={name} aria-label={name}>
              <h3>{name}</h3>
              {items.map(item => (
                <button key={item.key} type="button" className="dv-found" onClick={press(item.press)}><b>{item.name}</b>{item.meta && <span>{item.meta}</span>}</button>
              ))}
            </section>
          ))}
          {shown.length === 0 && <p className="dv-quiet">Nothing found</p>}
        </div>
      </form>
    </Sheet>
  )
}
