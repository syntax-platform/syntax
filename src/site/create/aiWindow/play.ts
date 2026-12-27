// Playing one lesson in a place where every page can be opened at any time: the chat card and Create. Each page has an
// engine of its own, so jumping to a page, or a page an AI has just changed, never disturbs the work on the others.
import { canShow, LessonEngine, pageSignature, standInFor, type LessonAction, type LessonReading, type LessonStep, type PageDoc } from '@syntax-platform/course'
import { canDrawPage } from '../../course/pages'
import { siteLessonTypes } from '../../course/lessonTypes'

interface Place { page: PageDoc; signature: string; engine: LessonEngine; standsIn: boolean }

/** A card lives as long as its chat, and a course goes on changing. A page it cannot play is there in its words. */
const place = (page: PageDoc, broken = false): Place => {
  const standsIn = broken || !canDrawPage(page.kind) || !canShow(page, { lessonTypes: siteLessonTypes })
  return { page, signature: pageSignature(page), engine: new LessonEngine([standsIn ? standInFor(page, true) : page], siteLessonTypes), standsIn }
}
const isOpen = ({ engine }: Place) => !['done', 'empty'].includes(engine.read().phase)

export class LessonPlay {
  private places: Place[]
  private at = 0
  private ended = false
  private readonly began = Date.now()
  private took = 0

  constructor(pages: readonly PageDoc[], at = 0) {
    this.places = pages.map(page => place(page))
    this.go(at)
  }

  /** The lesson as it is now. Work on a page that did not change is kept. */
  setPages(pages: readonly PageDoc[]) {
    const here = this.places[this.at]?.page.id
    this.places = pages.map(page => this.places.find(old => old.page.id === page.id && old.signature === pageSignature(page)) ?? place(page))
    const again = this.places.findIndex(({ page }) => page.id === here)
    this.at = again >= 0 ? again : Math.min(this.at, Math.max(0, this.places.length - 1))
    if (this.places.some(isOpen)) this.ended = false
  }

  /** Opens a page. One that was finished starts fresh. */
  go(at: number) {
    this.at = Math.max(0, Math.min(at, this.places.length - 1))
    this.ended = false
    const here = this.places[this.at]
    if (here && !isOpen(here)) this.places[this.at] = place(here.page, here.standsIn)
  }

  /** Whether the page that is open is only its words. */
  get standsIn() { return !this.ended && !!this.places[this.at]?.standsIn }

  /** The open page could not be drawn, whatever it said of itself. */
  giveUp() {
    const here = this.places[this.at]
    if (here) this.places[this.at] = place(here.page, true)
  }

  send(action: LessonAction) {
    if (action.type === 'restart') {
      this.places = this.places.map(({ page, standsIn }) => place(page, standsIn))
      this.at = 0
      this.ended = false
      return
    }
    const here = this.places[this.at]
    if (!here) return
    here.engine.send(action)
    if (action.type !== 'continue') return
    const next = [...this.places.keys()].sort((a, b) => Number(a <= this.at) - Number(b <= this.at) || a - b).find(i => isOpen(this.places[i]!))
    if (next === undefined) {
      this.ended = true
      this.took = Date.now() - this.began
    } else this.at = next
  }

  read(hasNext = false): LessonReading {
    const one = this.places[this.at]?.engine.read() ?? new LessonEngine([], siteLessonTypes).read()
    const each = this.places.map(({ engine }) => engine.read())
    const ids = (pick: (reading: LessonReading) => string[]) => each.flatMap(pick)
    const steps = each.map((reading, i): LessonStep => {
      const step = reading.steps[0]
      const outcome = step?.outcome ?? 'none'
      const now = !this.ended && i === this.at && ['ask', 'hint', 'read'].includes(reading.phase)
      return { id: this.places[i]!.page.id, outcome, state: now ? 'now' : outcome === 'none' ? 'todo' : outcome === 'shown' ? 'again' : 'done' }
    })
    return {
      ...one,
      ...(this.ended ? { phase: 'done', button: hasNext ? 'Next Lesson' : 'Finish Course', page: undefined, spent: this.took } as const : {}),
      index: this.ended ? this.places.length : this.at,
      count: this.places.length,
      steps,
      graded: ids(r => r.graded),
      mastered: ids(r => r.mastered),
      firstRight: ids(r => r.firstRight),
      missedPages: ids(r => r.missedPages),
    }
  }
}
