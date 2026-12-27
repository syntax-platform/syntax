import { amountOf, barOf, beginDoing, worthOf, type ChooseManyInput, type NumberLine, type PageContent, type PageDoc, type Picture, type RowThing, type SaidOne } from '@syntax-platform/course'
import type { Figure } from '@syntax-platform/course/parts/core/figure'
import { siteLessonTypes } from '../../../course/lessonTypes'
import { comparedWith, partOf } from '../figures/line/about'
import { answersOn, type Answered } from '../figures/line/stand'

type Bars = Extract<Figure, { type: 'bars' }>

/** Where the answers are in the picture. `order` is the answers as the eye meets them. */
export type InPicture = { order: number[] } & (
  | { of: 'line'; line: NumberLine; asked: readonly number[]; part: ReturnType<typeof partOf>; on: Answered }
  | { of: 'bars'; bars: Bars; answers: number[] }
  | { of: 'shapes'; picture: Picture; answers: ReadonlyMap<object, number> }
  | { of: 'row'; picture: Picture; row: RowThing; pieces: number[]; /** How many are drawn, and how many of them say what they are from the start. */ most: number; given: number }
)

/** The answer that each part is, or null unless every part is one answer and every answer one part. */
export function oneEach(places: readonly (number | null)[], parts: number): number[] | null {
  if (places.length !== parts || new Set(places).size !== parts || places.includes(null)) return null
  return Array.from({ length: parts }, (_, part) => places.indexOf(part))
}

const apart = (places: readonly number[]) => !places.includes(-1) && new Set(places).size === places.length
const byPlace = (places: readonly number[]) => places.map((_, i) => i).sort((a, b) => places[a]! - places[b]!)

function inDrawing(picture: Picture, input: ChooseManyInput, says: readonly SaidOne[]): InPicture | null {
  const named = picture.draw.filter(thing => (thing.type === 'box' || thing.type === 'shape') && !!thing.name && !('hold' in thing && thing.hold)) as { name: string }[]
  const shapes = named.length ? oneEach(says.map(one => { const at = named.findIndex(({ name }) => name === String(one)); return at < 0 ? null : at }), named.length) : null
  if (shapes) return { of: 'shapes', picture, order: shapes, answers: new Map(named.map((thing, i) => [thing, shapes[i]!])) }
  const [row, ...more] = picture.draw
  if (more.length || row?.type !== 'row' || row.tap || row.hold || row.of === 'part' || row.of === 'pane' || !Array.isArray(row.says)) return null
  // Either an answer is what a piece says, or it is the number of a piece that is still to come.
  const words = row.says
  const spoken = input.choices.map(({ label }) => (words.indexOf(label) === words.lastIndexOf(label) ? words.indexOf(label) : -1))
  if (apart(spoken) && typeof row.count === 'number' && Math.max(...spoken) < row.count) return { of: 'row', picture, row, pieces: spoken, most: row.count, given: row.count, order: byPlace(spoken) }
  const countAt = (solved: boolean) => amountOf(row.count, worthOf(picture, beginDoing(picture), { checked: solved, solved }))
  const count = countAt(false)
  const pieces = says.map(one => (typeof one === 'number' && Number.isInteger(one) && one > count && one <= words.length ? one - 1 : -1))
  return row.more && apart(pieces) && countAt(true) > Math.max(...pieces) ? { of: 'row', picture, row, pieces, most: Math.max(...pieces) + 1, given: count, order: byPlace(pieces) } : null
}

const known = new WeakMap<PageDoc, InPicture | null>()
/** The picture over a question that is its answers too: each has a place of its own in it, so it is pressed there and
 *  nothing is written twice. Null where one of them has none. */
export function inPicture(page: PageDoc): InPicture | null {
  if (page.kind !== 'choose-many') return null
  if (!known.has(page)) known.set(page, find(page))
  return known.get(page)!
}

function find(page: PageDoc): InPicture | null {
  const pictures = (page.before ?? []).filter((item: PageContent) => !('text' in item))
  const [item] = pictures
  if (pictures.length !== 1 || !item || !('figure' in item)) return null
  const input = page.input as ChooseManyInput
  const lessonType = siteLessonTypes.get('choose-many')!
  const says = input.choices.map(({ id }) => (lessonType.question!.says!(input, [id]) as readonly SaidOne[])[0]!)
  const { figure } = item
  if (figure.type === 'drawing') return inDrawing(figure, input, says)
  if (figure.type === 'bars') {
    const answers = oneEach(says.map(one => barOf(one, figure.bars)), figure.bars.length)
    return answers && { of: 'bars', bars: figure, answers, order: answers }
  }
  if (figure.type !== 'number-line' || figure.hop || figure.spot || figure.sum !== undefined) return null
  const asked = comparedWith(input.prompt).filter(at => at >= figure.low && at <= figure.high)
  const on = answersOn(figure, says, input.choices.map(({ label }) => label), asked)
  if (!on) return null
  const right = (is: boolean) => on.places.filter((_, i) => input.answers.includes(input.choices[i]!.id) === is)
  return { of: 'line', line: figure, asked, on, part: partOf(asked, right(true), right(false)), order: byPlace(on.places) }
}
