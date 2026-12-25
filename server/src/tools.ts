// What the tools of a connection can show. Every released MCP is packed with the course rules its card was built from,
// so those rules are asked, and nothing is kept by hand when a release moves up. The channel is what a connection
// says of itself: an older copy of the MCP run on someone's own computer looks like the release of its channel.
import { KindRegistry, type CourseDoc, type PageContent, type Problem } from '@syntax-platform/course'
import { courseKinds } from '@syntax-platform/course/parts'
import type { McpChannel } from './db/schema.ts'
import type { Actor } from './events.ts'

const LINE = { figure: { type: 'number-line', low: 0, high: 5 } }
const GRAPH = { plot: { curves: [{ formula: 'x' }] }, answer: { point: [2, 'answer'] } }
interface Packed { kinds: ReadonlySet<string>; line: boolean; graph: boolean }

const packedIn = async (release: string): Promise<Packed> => {
  const rules = (file: string) => import(new URL(`../node_modules/@syntax-platform/course/dist/${file}`, import.meta.resolve(release)).href)
  const [parts, core] = await Promise.all([rules('parts/index.js'), rules('index.js')]) as [{ courseKinds: typeof courseKinds }, { PageContent: typeof PageContent }]
  return { kinds: new Set(parts.courseKinds().names()), line: core.PageContent.safeParse(LINE).success, graph: core.PageContent.safeParse(GRAPH).success }
}
const PACKED: Record<McpChannel, Packed> = { stable: await packedIn('mcp-stable'), beta: await packedIn('mcp-beta') }

export const kinds = courseKinds()
const withoutPassages = kinds.list().filter(({ kind }) => kind !== 'passage').reduce((some, kind) => some.register(kind), new KindRegistry())

/** A card that does not know a passage leaves the page out, and its questions stand there with nothing to read. */
export const showsPassages = (actor?: Pick<Actor, 'kind' | 'tools'> | null): boolean =>
  actor?.kind !== 'ai' || !actor.tools || PACKED[actor.tools].kinds.has('passage')

/** The kinds of page to offer: what is already in a course can always be read and changed. */
export const kindsFor = (actor?: Pick<Actor, 'kind' | 'tools'> | null): KindRegistry => showsPassages(actor) ? kinds : withoutPassages

const isLine = (part: PageContent) => 'figure' in part && part.figure.type === 'number-line'
/** A graph with nothing to say of its own, or with a place for the answer. Older ones ask for words and take no answer. */
const isNewGraph = (part: PageContent) => 'plot' in part && (!!part.answer || !part.plot.prompt)

const hasAfter = (input: unknown) => ((input as { curves?: { after?: boolean }[] }).curves ?? []).some(curve => curve.after)

/** A picture that an AI puts in a course while the card of its own tools cannot draw it. What was there before stays. */
export function picturesNotShown(actor: Pick<Actor, 'kind' | 'tools'> | null | undefined, after: CourseDoc, before?: CourseDoc): Problem[] {
  if (actor?.kind !== 'ai' || !actor.tools) return []
  const can = PACKED[actor.tools]
  const found = (course: CourseDoc, is: (part: PageContent) => boolean) => course.lessons.flatMap((lesson, li) => lesson.pages.flatMap((page, pi) =>
    page.before?.some(is) || (is === isNewGraph && page.kind === 'plot' && hasAfter(page.input)) ? [{ id: `${lesson.id}/${page.id}`, at: `lessons[${li}].pages[${pi}].before` }] : []))
  const added = (is: (part: PageContent) => boolean) => {
    const had = new Set(before ? found(before, is).map(page => page.id) : [])
    return found(after, is).filter(page => !had.has(page.id))
  }
  return [
    ...(can.line ? [] : added(isLine).map(({ at }) => ({ at, code: 'figure-not-shown', message: 'These tools cannot show a number line.', fix: 'Say it in words in the question, or use a plot page.' }))),
    ...(can.graph ? [] : added(isNewGraph).map(({ at }) => ({ at, code: 'figure-not-shown', message: 'These tools cannot draw an answer into a graph, or a curve at the end.', fix: 'Give a plot above a question a "prompt" that says what it shows, and leave "answer" and "after" out.' }))),
  ]
}
