// Playing one lesson in a place where every page can be opened at any time: the chat card and Create. Each page has an
// engine of its own, so jumping to a page, or a page an AI has just changed, never disturbs the work on the others.
import { LessonEngine, pageSignature, type LessonAction, type LessonReading, type LessonStep, type PageDoc } from '@syntax-platform/course'
import { canDrawPage } from '../../course/pages'
import { siteCourseKinds } from '../../course/kinds'

interface Place { page: PageDoc; signature: string; engine: LessonEngine }

const place = (page: PageDoc): Place => ({
  page, signature: pageSignature(page), engine: new LessonEngine([page], siteCourseKinds, { drawable: canDrawPage }),
})
const isOpen = ({ engine }: Place) => !['done', 'empty'].includes(engine.read().phase)

export class LessonPlay {
  private places: Place[]
  private at = 0
  private ended = false
  private readonly began = Date.now()
  private took = 0

  constructor(pages: readonly PageDoc[], at = 0) {
    this.places = pages.map(place)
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
    if (here && !isOpen(here)) this.places[this.at] = place(here.page)
  }

  send(action: LessonAction) {
    if (action.type === 'restart') {
      this.places = this.places.map(({ page }) => place(page))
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
    const one = this.places[this.at]?.engine.read() ?? new LessonEngine([], siteCourseKinds).read()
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
