import type { ReactNode } from 'react'
import { BadgeCheck } from 'lucide-react'
import type { CourseCoverCourse } from '../components/CourseCover'
import { LessonPicture } from '../pixelCards/LessonTile'
import { RowList } from '../ui/page'
import { Sheet } from '../ui/sheet'
import './detailSheet.css'

export interface DetailSheetProps {
  open: boolean
  onClose: () => void
  name: string
  cover: CourseCoverCourse
  maker: string
  /** Made by Syntax or by a school Syntax knows. */
  official?: boolean
  about: string
  /** `Row`s: the steps of a lesson, or the lessons of a bundle. */
  inside: ReactNode
  /** The sheet's one key, and at most one quiet button beside it. */
  actions: ReactNode
  children?: ReactNode
  testId: string
}

/** A look at a lesson or a bundle before adding it: who made it, what it is about and what is inside. */
export function DetailSheet({ open, onClose, name, cover, maker, official, about, inside, actions, children, testId }: DetailSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={name} description={about} testId={testId}>
      <div className="sx-detail-head">
        <div className="sx-detail-cover">
          <LessonPicture lesson={cover} size="large" />
        </div>
        <div className="sx-detail-words">
          <p className="sx-detail-maker">
            {maker}
            {official && <BadgeCheck size={15} strokeWidth={2.2} role="img" aria-label="Official" />}
          </p>
          <p className="sx-detail-about">{about}</p>
        </div>
      </div>
      <RowList className="sx-detail-inside" aria-label="Inside">{inside}</RowList>
      {children}
      <div className="sx-library-sheet-foot">{actions}</div>
    </Sheet>
  )
}
