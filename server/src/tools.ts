// What the tools of a connection can show. Every released MCP is packed with the course rules its card was built from,
// so those rules are asked, and nothing is kept by hand when a release moves up. The channel is what a connection
// says of itself: an older copy of the MCP run on someone's own computer looks like the release of its channel.
import { KindRegistry, withoutParts, type CourseDoc, type LessonDoc, type PageContent, type Problem } from '@syntax-platform/course'
import { courseKinds } from '@syntax-platform/course/parts'
import type { McpChannel } from './db/schema.ts'
import type { Actor } from './events.ts'

const LINE = { figure: { type: 'number-line', low: 0, high: 5 } }
const PROGRAM = { figure: { type: 'program', language: 'python', code: 'print(1)' } }
interface Packed { kinds: ReadonlySet<string>; line: boolean; parts: boolean }

const packedIn = async (release: string): Promise<Packed> => {
  const rules = (file: string) => import(new URL(`../node_modules/@syntax-platform/course/dist/${file}`, import.meta.resolve(release)).href)
  const [parts, core] = await Promise.all([rules('parts/index.js'), rules('index.js')]) as [{ courseKinds: typeof courseKinds }, { PageContent: typeof PageContent }]
  return { kinds: new Set(parts.courseKinds().names()), line: core.PageContent.safeParse(LINE).success, parts: core.PageContent.safeParse(PROGRAM).success }
}
const PACKED: Record<McpChannel, Packed> = { stable: await packedIn('mcp-stable'), beta: await packedIn('mcp-beta') }

export const kinds = courseKinds()
const withoutPassages = kinds.list().filter(({ kind }) => kind !== 'passage').reduce((some, kind) => some.register(kind), new KindRegistry())

/** A card that does not know a passage leaves the page out, and its questions stand there with nothing to read. */
export const showsPassages = (actor?: Pick<Actor, 'kind' | 'tools'> | null): boolean =>
  actor?.kind !== 'ai' || !actor.tools || PACKED[actor.tools].kinds.has('passage')

/** The kinds of page to offer: what is already in a course can always be read and changed. */
export const kindsFor = (actor?: Pick<Actor, 'kind' | 'tools'> | null): KindRegistry => showsPassages(actor) ? kinds : withoutPassages

/** Words that light a picture. A card that does not know them would leave the page out, so it gets them as plain text. */
export const showsParts = (actor?: Pick<Actor, 'kind' | 'tools'> | null): boolean =>
  actor?.kind !== 'ai' || !actor.tools || PACKED[actor.tools].parts

/** A course as the card of these tools can draw it. */
export const asShownTo = <C extends { lessons: LessonDoc[] }>(actor: Pick<Actor, 'kind' | 'tools'> | null | undefined, course: C): C =>
  showsParts(actor) ? course : { ...course, lessons: course.lessons.map(lesson => ({ ...lesson, pages: lesson.pages.map(withoutParts) })) }

/** A number line that an AI puts in a course while the card of its own tools cannot draw one. What was there before stays. */
export function linesNotShown(actor: Pick<Actor, 'kind' | 'tools'> | null | undefined, after: CourseDoc, before?: CourseDoc): Problem[] {
  if (actor?.kind !== 'ai' || !actor.tools || PACKED[actor.tools].line) return []
  const lined = (course: CourseDoc) => course.lessons.flatMap((lesson, li) => lesson.pages.flatMap((page, pi) =>
    page.before?.some(part => 'figure' in part && part.figure.type === 'number-line') ? [{ id: `${lesson.id}/${page.id}`, at: `lessons[${li}].pages[${pi}].before` }] : []))
  const had = new Set(before ? lined(before).map(page => page.id) : [])
  return lined(after).filter(page => !had.has(page.id)).map(({ at }) => ({
    at, code: 'figure-not-shown', message: 'These tools cannot show a number line.', fix: 'Say it in words in the question, or use a plot page.',
  }))
}
