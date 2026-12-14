import { CourseCover } from '../components/CourseCover'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import type { AddCatalogEntry } from './addData'

export interface AddToolSheetProps {
  open: boolean
  /** The tool being looked at. Kept while the sheet closes so it never empties mid-slide. */
  entry: AddCatalogEntry | null
  isAdded: boolean
  onClose: () => void
  onAdd: (entry: AddCatalogEntry) => void
  onSeeIt: () => void
}

/**
 * "Look before adding" for a tool on Add (map section 2): its cover, name, author,
 * what it does and where it will appear. A tool has no Course page, so this sheet
 * is what pressing a tool's card opens.
 */
export function AddToolSheet({ open, entry, isAdded, onClose, onAdd, onSeeIt }: AddToolSheetProps) {
  return (
    <Sheet
      open={open && Boolean(entry)}
      onClose={onClose}
      title={entry?.name ?? 'Tool'}
      description={entry ? `Tool, ${entry.authorLabel}` : ''}
      testId={open ? 'add-tool-sheet' : undefined}
    >
      {entry && (
        <div className="sx-add-tool-look" data-testid="add-tool-look">
          {entry.coverCourse && (
            <div className="sx-add-tool-look-cover">
              <CourseCover course={entry.coverCourse} showBadgeSlot={false} showProgressLine={false} />
            </div>
          )}
          <p className="sx-add-tool-look-desc" data-testid="add-tool-author">Tool, {entry.authorLabel}</p>
          {entry.description && <p className="sx-add-tool-look-desc">{entry.description}</p>}
          {entry.appearsIn && <p className="sx-add-tool-look-desc">{entry.appearsIn}</p>}
          <div className="sx-set-dialog-actions">
            {isAdded ? (
              <Key
                tone="quiet"
                size="small"
                width="words"
                data-testid="add-tool-see-it"
                onClick={onSeeIt}
              >
                See It
              </Key>
            ) : (
              <Key
                tone="ink"
                size="small"
                width="words"
                data-testid="add-tool-add"
                onClick={() => onAdd(entry)}
              >
                Add
              </Key>
            )}
          </div>
        </div>
      )}
    </Sheet>
  )
}
