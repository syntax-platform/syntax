import { BadgeCheck } from 'lucide-react'
import './officialMark.css'

/** The check that says Syntax made it, beside a name wherever a lesson, a bundle or a maker is named. */
export function OfficialMark({ size = 16 }: { size?: number }) {
  return <BadgeCheck className="sx-official-check" size={size} strokeWidth={2.2} role="img" aria-label="Official" />
}
