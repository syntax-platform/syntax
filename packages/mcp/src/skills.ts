// The skills a course server adds to its own copy, such as the ones an admin of Syntax has. They are served three ways so
// any host finds them: the MCP skills extension (SEP-2640), plain resources, and prompts, which some apps list as
// commands. How a course is made is no skill: every AI is told it in the answers to its calls (teach.ts).
import { createHash } from 'node:crypto'

/** `text` is the whole file, and `body` is it without the fields at its top. */
export interface Skill { name: string; description: string; text: string; body: string }

export const SKILLS_EXTENSION = 'io.modelcontextprotocol/skills'
/** How long a host may keep a list or a file. */
export const keep = (own: boolean) => ({ ttlMs: 60 * 60_000, cacheScope: own ? 'private' as const : 'public' as const })

export function serve(skills: readonly Skill[]) {
  const served = skills.map(skill => {
    const uri = `skill://${skill.name}/SKILL.md`
    const bytes = Buffer.from(skill.text, 'utf8')
    return {
      ...skill, uri,
      entry: {
        uri, frontmatter: { name: skill.name, description: skill.description },
        resources: [{ uri, digest: `sha256:${createHash('sha256').update(bytes).digest('hex')}`, size: bytes.length }],
      },
    }
  })
  return {
    all: served,
    at: (uri: string) => served.find(skill => skill.uri === uri),
    named: (name: string) => served.find(skill => skill.name === name),
  }
}
