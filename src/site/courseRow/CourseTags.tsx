import { subtypeOf, typeOf } from '@syntax-platform/course'
import { BadgeCheck, BookOpen, ChartNoAxesColumn, Clock, CodeXml, Earth, FlaskConical, Globe, Landmark, Languages, Lock, Palette, Pi, type LucideIcon } from 'lucide-react'
import type { CourseCoverHue } from '../library/libraryModel'
import '../components/courseCover.css'
import './courseTags.css'

/** A small fact about a course. One with a colour is a fact to look for; a plain one only says it. */
export interface CourseTag {
  label: string
  hue?: CourseCoverHue
  icon?: LucideIcon
}

/** One colour and one mark for each type, so a long list can be read by colour. */
const TYPES: Readonly<Record<string, { hue: CourseCoverHue; icon: LucideIcon }>> = {
  Math: { hue: 'blue', icon: Pi },
  English: { hue: 'rose', icon: BookOpen },
  Science: { hue: 'teal', icon: FlaskConical },
  Computing: { hue: 'violet', icon: CodeXml },
  History: { hue: 'amber', icon: Landmark },
  Geography: { hue: 'green', icon: Earth },
  Languages: { hue: 'coral', icon: Languages },
  Arts: { hue: 'plum', icon: Palette },
  Business: { hue: 'orange', icon: ChartNoAxesColumn },
}

export const SYNTAX_TAG: CourseTag = { label: 'Syntax', icon: BadgeCheck }

/** What it is about, in the narrowest word we know, in the colour of its type. */
export function subjectTag(subject: string | null | undefined): CourseTag | null {
  const type = typeOf(subject)
  return type ? { label: subtypeOf(subject) ?? type, ...TYPES[type] } : null
}

export const levelTag = (level: string | null | undefined): CourseTag | null => (level ? { label: level } : null)

export const tagsOf = (...tags: readonly (CourseTag | null | false | undefined)[]): CourseTag[] => tags.filter(tag => Boolean(tag)) as CourseTag[]

/** They keep to one line: one with no room is left out whole, never cut in the middle. */
export function CourseTags({ tags, testId }: { tags: readonly CourseTag[]; testId?: string }) {
  if (tags.length === 0) return null
  return (
    <span className="sx-tags" data-testid={testId}>
      {tags.map(({ label, hue, icon: Icon }) => (
        <span key={label} className={`sx-tag${hue ? ` sx-lib-hue-${hue}` : ''}`} data-hue={hue}>
          {Icon && <Icon strokeWidth={2.4} aria-hidden="true" />}
          <span>{label}</span>
        </span>
      ))}
    </span>
  )
}
