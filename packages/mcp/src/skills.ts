// The skills, served three ways so any host finds them: the MCP skills extension (SEP-2640), plain
// resources, and prompts, which some apps list as commands.
import { createHash } from 'node:crypto'
import { REFERENCES, SKILLS } from '@syntax-platform/course/directions'

export const SKILLS_EXTENSION = 'io.modelcontextprotocol/skills'
/** How long a host may keep a list or a file. The course skills are the same for everyone; what a course server adds is not. */
export const keep = (own: boolean) => ({ ttlMs: 60 * 60_000, cacheScope: own ? 'private' as const : 'public' as const })

/** One skill: `text` is the whole file, `body` is it without the lines at its top. */
export interface Skill { name: string; description: string; text: string; body: string }

const sizeOf = (uri: string, text: string) => {
  const bytes = Buffer.from(text, 'utf8')
  return { uri, digest: `sha256:${createHash('sha256').update(bytes).digest('hex')}`, size: bytes.length }
}

function serve(skills: readonly Skill[]) {
  const served = skills.map(skill => {
    const folder = `skill://${skill.name}`
    const uri = `${folder}/SKILL.md`
    // The files beside it, which SKILL.md names by their path in this folder.
    const beside = SKILLS.includes(skill) ? REFERENCES.filter(file => file.skill === skill.name).map(({ path, text }) => ({ uri: `${folder}/${path}`, name: `${skill.name}/${path}`, text })) : []
    return {
      ...skill, uri, beside,
      entry: {
        uri,
        frontmatter: { name: skill.name, description: skill.description },
        resources: [{ uri, text: skill.text }, ...beside].map(file => sizeOf(file.uri, file.text)),
      },
    }
  })
  const files = new Map(served.flatMap(skill => [{ uri: skill.uri, text: skill.text }, ...skill.beside].map(file => [file.uri, file.text])))
  return {
    all: served,
    at: (uri: string) => served.find(skill => skill.uri === uri),
    named: (name: string) => served.find(skill => skill.name === name),
    /** The words of any file of any skill. */
    read: (uri: string) => files.get(uri),
  }
}
const COURSE_SKILLS = serve(SKILLS)
/** The course skills, after the ones a course server adds. */
export const skillsWith = (first: readonly Skill[] | undefined) => (first?.length ? serve([...first, ...SKILLS]) : COURSE_SKILLS)
