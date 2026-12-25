// What the tools of a connection can show. Every released MCP is packed with the course rules its card was built from,
// so those rules are asked, and nothing is kept by hand when a release moves up. The channel is what a connection
// says of itself: an older copy of the MCP run on someone's own computer looks like the release of its channel.
import { KindRegistry, withoutParts, type CourseDoc, type LessonDoc, type PageContent, type Problem } from '@syntax-platform/course'
import { courseKinds } from '@syntax-platform/course/parts'
import type { McpChannel } from './db/schema.ts'
import type { Actor } from './events.ts'

/** The pictures that came after the first release of the tools, each with one that is small and right. */
const LATER = {
  'take-hold': { name: 'a page whose drawing is moved', sample: null },
  'number-line': { name: 'a number line', sample: { type: 'number-line', low: 0, high: 5 } },
  drawing: { name: 'a drawing', sample: { type: 'drawing', says: 'A dot.', draw: [{ type: 'point', at: [0, 0] }] } },
}
type Later = keyof typeof LATER
const PROGRAM = { figure: { type: 'program', language: 'python', code: 'print(1)' } }
interface Packed { kinds: ReadonlySet<string>; figures: ReadonlySet<string>; parts: boolean }

const packedIn = async (release: string): Promise<Packed> => {
  const rules = (file: string) => import(new URL(`../node_modules/@syntax-platform/course/dist/${file}`, import.meta.resolve(release)).href)
  const [parts, core] = await Promise.all([rules('parts/index.js'), rules('index.js')]) as [{ courseKinds: typeof courseKinds }, { PageContent: typeof PageContent }]
  return { kinds: new Set(parts.courseKinds().names()), figures: new Set(Object.values(LATER).flatMap(({ sample }) => (sample && core.PageContent.safeParse({ figure: sample }).success ? [sample.type] : []))), parts: core.PageContent.safeParse(PROGRAM).success }
}
const PACKED: Record<McpChannel, Packed> = { stable: await packedIn('mcp-stable'), beta: await packedIn('mcp-beta') }

export const kinds = courseKinds()
/** The kinds that came after the first release of the tools. */
const NEWER = ['passage', 'take-hold']
const shownBy = ({ kinds: known }: Packed) => kinds.list().filter(({ kind }) => !NEWER.includes(kind) || known.has(kind)).reduce((some, kind) => some.register(kind), new KindRegistry())
const OFFERED: Record<McpChannel, KindRegistry> = { stable: shownBy(PACKED.stable), beta: shownBy(PACKED.beta) }

/** A card that does not know a passage leaves the page out, and its questions stand there with nothing to read. */
export const showsPassages = (actor?: Pick<Actor, 'kind' | 'tools'> | null): boolean =>
  actor?.kind !== 'ai' || !actor.tools || PACKED[actor.tools].kinds.has('passage')

/** The kinds of page to offer: what is already in a course can always be read and changed. */
export const kindsFor = (actor?: Pick<Actor, 'kind' | 'tools'> | null): KindRegistry => actor?.kind === 'ai' && actor.tools ? OFFERED[actor.tools] : kinds

/** Words that light a picture. A card that does not know them would leave the page out, so it gets them as plain text. */
export const showsParts = (actor?: Pick<Actor, 'kind' | 'tools'> | null): boolean =>
  actor?.kind !== 'ai' || !actor.tools || PACKED[actor.tools].parts

/** A course as the card of these tools can draw it. */
export const asShownTo = <C extends { lessons: LessonDoc[] }>(actor: Pick<Actor, 'kind' | 'tools'> | null | undefined, course: C): C =>
  showsParts(actor) ? course : { ...course, lessons: course.lessons.map(lesson => ({ ...lesson, pages: lesson.pages.map(withoutParts) })) }

/** A picture that an AI puts in a course while the card of its own tools cannot draw it. What was there before stays. */
export function figuresNotShown(actor: Pick<Actor, 'kind' | 'tools'> | null | undefined, after: CourseDoc, before?: CourseDoc): Problem[] {
  if (actor?.kind !== 'ai' || !actor.tools) return []
  const { figures, kinds: known } = PACKED[actor.tools]
  const seen = (course: CourseDoc) => course.lessons.flatMap((lesson, li) => lesson.pages.flatMap((page, pi) => [
    ...(page.kind === 'take-hold' && !known.has(page.kind) ? [{ id: `${lesson.id}/${page.id}/take-hold`, at: `lessons[${li}].pages[${pi}].kind`, type: 'take-hold' as Later }] : []),
    ...(page.before ?? []).flatMap(part => ('figure' in part && part.figure.type in LATER && !figures.has(part.figure.type)
      ? [{ id: `${lesson.id}/${page.id}/${part.figure.type}`, at: `lessons[${li}].pages[${pi}].before`, type: part.figure.type as Later }] : [])),
  ]))
  const had = new Set(before ? seen(before).map(one => one.id) : [])
  return seen(after).filter(one => !had.has(one.id)).map(({ at, type }) => ({
    at, code: 'figure-not-shown', message: `These tools cannot show ${LATER[type].name}.`, fix: type === 'take-hold' ? 'Use a plot or a change-and-see page.' : 'Say it in words in the question, or use a plot page.',
  }))
}
