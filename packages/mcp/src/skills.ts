// The skills, served three ways so any host finds them: the MCP skills extension (SEP-2640), plain
// resources, and prompts, which some apps list as commands.
import { createHash } from 'node:crypto'
import { SKILLS } from '@syntax-platform/course/directions'

export const SKILLS_EXTENSION = 'io.modelcontextprotocol/skills'
/** What the skills extension asks an answer to say about keeping it. */
export const KEEP = { ttlMs: 60 * 60_000, cacheScope: 'public' } as const

export const served = SKILLS.map(skill => {
  const uri = `skill://${skill.name}/SKILL.md`
  const bytes = Buffer.from(skill.text, 'utf8')
  return {
    ...skill,
    uri,
    entry: {
      uri,
      frontmatter: { name: skill.name, description: skill.description },
      resources: [{ uri, digest: `sha256:${createHash('sha256').update(bytes).digest('hex')}`, size: bytes.length }],
    },
  }
})
export const skillAt = (uri: string) => served.find(skill => skill.uri === uri)
export const skillNamed = (name: string) => served.find(skill => skill.name === name)
