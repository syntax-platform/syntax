// What the tools of a connection can show. Every released MCP is packed with the course rules its card was built from,
// so those rules are asked, and nothing is kept by hand when a release moves up. The channel is what a connection
// says of itself: an older copy of the MCP run on someone's own computer looks like the release of its channel.
import { KindRegistry } from '@syntax-platform/course'
import { courseKinds } from '@syntax-platform/course/parts'
import type { McpChannel } from './db/schema.ts'
import type { Actor } from './events.ts'

const packedIn = async (release: string): Promise<ReadonlySet<string>> => {
  const rules = new URL('../node_modules/@syntax-platform/course/dist/parts/index.js', import.meta.resolve(release))
  const { courseKinds: packed } = await import(rules.href) as { courseKinds: typeof courseKinds }
  return new Set(packed().names())
}
const PACKED: Record<McpChannel, ReadonlySet<string>> = { stable: await packedIn('mcp-stable'), beta: await packedIn('mcp-beta') }

export const kinds = courseKinds()
const withoutPassages = kinds.list().filter(({ kind }) => kind !== 'passage').reduce((some, kind) => some.register(kind), new KindRegistry())

/** A card that does not know a passage leaves the page out, and its questions stand there with nothing to read. */
export const showsPassages = (actor?: Pick<Actor, 'kind' | 'tools'> | null): boolean =>
  actor?.kind !== 'ai' || !actor.tools || PACKED[actor.tools].has('passage')

/** The kinds of page to offer: what is already in a course can always be read and changed. */
export const kindsFor = (actor?: Pick<Actor, 'kind' | 'tools'> | null): KindRegistry => showsPassages(actor) ? kinds : withoutPassages
