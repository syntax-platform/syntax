// TRIAL ONLY (trial/community-browse). Never merged. Switches from the address: ?look=a|b and ?makers=few|many.
import type { Maker } from '@syntax-platform/course/actions'
import type { SiteCourse } from '../../courses'
import type { CourseCoverHue } from '../../library/libraryModel'
import { siteCourseToLibraryCourse } from '../../library/libraryData'
import type { CommunityCourse } from '../community'

const params = () => new URLSearchParams(window.location.search)
export const trialLook = (): 'a' | 'b' | 'c' | 'tabs' => {
  const look = params().get('look')
  return look === 'a' || look === 'b' || look === 'c' ? look : 'tabs'
}
const makersMode = () => params().get('makers')

/** Test accounts, named as what they are, that published copies of Syntax's own course files. */
const ACCOUNTS = ['Second Account', 'Third Account', 'Fourth Account', 'Fifth Account', 'Sixth Account', 'Seventh Account', 'Eighth Account', 'Ninth Account', 'Tenth Account', 'Eleventh Account', 'Twelfth Account', 'Thirteenth Account']

export function trialExtra(official: readonly SiteCourse[]): CommunityCourse[] {
  const mode = makersMode()
  if (mode !== 'few' && mode !== 'many') return []
  const accounts = mode === 'few' ? ACCOUNTS.slice(0, 2) : ACCOUNTS
  const out: CommunityCourse[] = []
  accounts.forEach((name, i) => {
    const count = mode === 'few' ? 3 - i : 1 + ((i * 7) % 3)
    for (let k = 0; k < count; k++) {
      const base = official[(i * 7 + k * 3 + 2) % official.length]!
      const maker: Maker = { id: `test-${i + 2}`, name, official: false }
      const site: SiteCourse = { ...base, id: `${base.id}--${maker.id}`, author: name, maker }
      out.push({ site, course: siteCourseToLibraryCourse(site) })
    }
  })
  return out
}

const HUES: CourseCoverHue[] = ['blue', 'violet', 'amber', 'rose', 'green', 'teal', 'indigo', 'emerald', 'sky', 'orange', 'coral', 'plum']
export function hueOf(name: string): CourseCoverHue {
  if (name === 'Syntax') return 'blue'
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return HUES[h % HUES.length]!
}

/** The query after the hash route: #/settings/community/courses?subject=Math */
export function routeQuery(): URLSearchParams {
  const hash = window.location.hash
  const at = hash.indexOf('?')
  if (at >= 0) return new URLSearchParams(hash.slice(at + 1))
  return new URLSearchParams()
}

/** A shelf shows one course from each maker before a second from any. */
export function mixMakers<T extends { course: { author: string } }>(list: readonly T[]): T[] {
  const groups = new Map<string, T[]>()
  for (const item of list) groups.set(item.course.author, [...(groups.get(item.course.author) ?? []), item])
  const out: T[] = []
  for (let round = 0; out.length < list.length; round++) for (const group of groups.values()) if (group[round]) out.push(group[round]!)
  return out
}
