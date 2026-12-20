// Who made a course. A maker is an account, and the official check belongs to the account: an admin of Syntax gives it
// (server/src/courses.ts, setOfficial), and the server sends it with every course. Nothing a course file says about
// itself is ever a maker, only a name somebody typed.
import type { Maker } from '@syntax-platform/course/actions'

export type { Maker }

/** The account Syntax's own course files belong to. They come inside the website, so no server is asked. */
export const SYNTAX_MAKER: Maker = { id: 'syntax', name: 'Syntax', official: true }

export const isOfficial = (course: { maker?: Maker | null }): boolean => course.maker?.official === true

/** The name to show: the account's, else the one the file gives. Only an account may be called Syntax. */
export function makerName(maker: Maker | null | undefined, claimed: string | null | undefined): string {
  if (maker) return maker.name
  const name = claimed?.trim() ?? ''
  return /^syntax$/i.test(name.normalize('NFKC')) ? '' : name
}

export const byLine = (author: string): string => (author ? `By ${author}` : 'No Maker Named')
