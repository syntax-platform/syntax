// What the tools of a connection can show. Stable's MCP is packed with the course rules its card was built from, so those
// rules are asked, and nothing is kept by hand when it moves up. Beta's uses the rules of this server. The channel is what a connection
// says of itself: an older copy of the MCP run on someone's own computer looks like the release of its channel.
import { asShownIn, CANNOT_PLAY, LessonTypes, offeredOf, PageContent, type CourseDoc, type LessonDoc, type PageDoc, type Shows } from '@syntax-platform/course'
import { courseLessonTypes } from '@syntax-platform/course/parts'
import type { McpChannel } from './db/schema.ts'
import type { Actor } from './events.ts'

const packedIn = async (release: string): Promise<Shows & { lessonTypes: LessonTypes }> => {
  const rules = (file: string) => import(new URL(`../node_modules/@syntax-platform/course/dist/${file}`, import.meta.resolve(release)).href)
  const [parts, doc] = await Promise.all([rules('parts/index.js'), rules('doc.js')])
  // Rules packed before 26 December 2026 call it courseKinds.
  return { lessonTypes: (parts.courseLessonTypes ?? parts.courseKinds)(), content: doc.PageContent }
}

export const lessonTypes = courseLessonTypes()
const PACKED = { stable: await packedIn('mcp-stable'), beta: { lessonTypes, content: PageContent } } satisfies Record<McpChannel, Shows & { lessonTypes: LessonTypes }>
/** The finished lesson types (packages/course/src/offered.ts), and of those, what the tools of each channel know. */
export const OFFERED = offeredOf(lessonTypes)
const KNOWN = Object.fromEntries(Object.entries(PACKED).map(([channel, packed]) => [channel, offeredOf(OFFERED, packed.lessonTypes.names())])) as Record<McpChannel, LessonTypes>

type Tools = Pick<Actor, 'kind' | 'tools' | 'runId'>
/** The lesson types these tools are told of; a person's own page may be of any. A page is refused only when its lesson type is not
 *  in OFFERED: one that is finished and that only the tools do not know is kept, and their card shows its words. */
export const lessonTypesFor = (actor?: Tools | null): LessonTypes => (actor?.kind === 'person' ? lessonTypes : actor?.kind === 'ai' && actor.tools ? KNOWN[actor.tools] : OFFERED)
export const showsPassages = (actor?: Tools | null): boolean => !!lessonTypesFor(actor).get('passage')

/** The pages as the card of these tools can show them. A released card leaves out a page it does not know, and the
 *  questions after it then ask about something nobody was shown. Only an MCP names a run; a program that reads a course
 *  by itself gets it as it is. */
export function pagesForCard(pages: readonly PageDoc[], actor: Tools): PageDoc[] {
  const packed = actor.kind === 'ai' && actor.tools && actor.runId ? PACKED[actor.tools] : null
  return packed ? pages.map(page => asShownIn(page, packed)) : [...pages]
}
export const courseForCard = (course: CourseDoc, actor: Tools): CourseDoc =>
  ({ ...course, lessons: course.lessons.map(lesson => ({ ...lesson, pages: pagesForCard(lesson.pages, actor) })) })

/** One lesson, which the card and the AI both read, by the same call. The AI changes the pages as they are. */
export function lessonForCard(lesson: LessonDoc, actor: Tools): { lesson: LessonDoc; asSaved?: PageDoc[] } {
  const pages = pagesForCard(lesson.pages, actor)
  const asSaved = lesson.pages.filter((page, n) => page !== pages[n])
  return asSaved.length ? { lesson: { ...lesson, pages }, asSaved } : { lesson }
}

/** An AI that sends back what only stood for a page would lose the page. */
export const sendsStandIn = (sent: unknown): boolean => (JSON.stringify(sent) ?? '').includes(CANNOT_PLAY)
export const KEEP_PAGE = 'One of these pages is only the words of a page that this chat cannot play. Leave it out: Syntax keeps the page as it is. To change it, send its own fields, from "asSaved" in read_lesson.'
