import type { CSSProperties } from 'react'
import { PieceSign, type Picking } from '../choose-many/pick'
import type { InPicture } from '../choose-many/inPicture'

const GAP = 10, MOST = 104

/** A row whose pieces are the answers. The ones that are only given lie flat, and the ones to press are solid. A piece that is
 *  still to come has its number until the page is over, and then what it says. */
export function PickedRow({ picking, settled, wide, tall }: { picking: Picking & { placed: Extract<InPicture, { of: 'row' }> }; settled: boolean; wide: number; tall: number }) {
  const { row, pieces, most, given } = picking.placed
  const words = row.says as string[]
  const coming = !!row.more
  const across = Math.min(most, typeof row.across === 'number' ? row.across : most <= 5 ? most : Math.ceil(most / Math.ceil(most / 5)))
  const cell = Math.max(44, Math.min(MOST, (wide - GAP * (across - 1)) / across, (tall - GAP * (Math.ceil(most / across) - 1)) / Math.ceil(most / across)))
  return (
    <div className="d-picks" style={{ gridTemplateColumns: `repeat(${across}, ${cell}px)`, gridAutoRows: cell, gap: GAP, '--cell': `${cell}px` } as CSSProperties}>
      {Array.from({ length: most }, (_, i) => {
        const answer = pieces.indexOf(i)
        if (answer < 0) return <span key={i} className="d-given" data-empty={(!settled && i >= given) || undefined} aria-hidden="true">{settled || i < given ? words[i] : i + 1}</span>
        return <button key={i} type="button" {...picking.part(answer, settled && coming ? `${i + 1}, ${words[i]}` : undefined)} className="sx-page-choice sx-solid"><b>{coming && !settled ? i + 1 : words[i]}</b><PieceSign look={picking.look(answer)} /></button>
      })}
    </div>
  )
}
