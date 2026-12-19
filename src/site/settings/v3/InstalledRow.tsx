import { GripVertical, Wrench } from 'lucide-react'
import { CourseCover } from '../../components/CourseCover'
import { Slot } from '../../slots/Part'
import { Button, Switch } from '../../ui/action'
import { MenuItem } from '../../ui/menu'
import { Row } from '../../ui/page'
import type { InstalledItem } from './installedItems'
import { MoreMenu } from './RowControls'

export interface InstalledRowProps {
  row: InstalledItem
  href?: string
  onOpen?: () => void
  onTurn: (row: InstalledItem, on: boolean) => void
  onRepair: (row: InstalledItem) => void
  onRemove: (row: InstalledItem) => void
  /** Another course is being dragged over this one. */
  dropHere?: boolean
  /** Given when the list can be put in another order. */
  order?: { first: boolean; last: boolean; move: (step: -1 | 1) => void }
}

/** One course or tool on this device: its picture and name, on or off, and what else can be done with it. */
export function InstalledRow({ row, href, onOpen, onTurn, onRepair, onRemove, dropHere = false, order }: InstalledRowProps) {
  const icon = (
    <>
      {order && (
        <span className="sx-set-grip" draggable title="Drag to Reorder" aria-hidden="true" data-testid={`installed-drag-${row.id}`}>
          <GripVertical size={18} strokeWidth={2} />
        </span>
      )}
      {row.cover ? (
        <span className="sx-set-cover">
          <CourseCover course={row.cover} showBadgeSlot={false} showProgressLine={false} />
        </span>
      ) : (
        <span className="sx-set-tool">
          <Wrench size={20} strokeWidth={2} aria-hidden="true" />
        </span>
      )}
    </>
  )

  const meta = row.brokenReason ? (
    <span data-testid={`extension-broken-${row.id}`}>{row.brokenReason}</span>
  ) : row.enabled ? undefined : (
    <span data-testid={`extension-open-${row.id}-value`}>
      <span data-testid={`extension-off-label-${row.id}`}>Off</span>
    </span>
  )

  const end = (
    <>
      {row.item && (
        <Slot
          id="extensions.row.actions@1"
          model={{ record: row.item.record, isBroken: Boolean(row.brokenReason) }}
          className="sx-set-slot"
        />
      )}
      {row.brokenReason ? (
        <Button size="compact" data-testid={`extension-repair-${row.id}`} onClick={() => onRepair(row)}>
          Repair
        </Button>
      ) : row.item ? (
        <Switch
          ariaLabel={row.name}
          checked={row.enabled}
          data-testid={`extension-toggle-${row.id}`}
          onCheckedChange={on => onTurn(row, on)}
        />
      ) : null}
      <MoreMenu label={`${row.name} Options`} testId={`extension-open-${row.id}`}>
        {close => (
          <>
            {order && (
              <>
                <MenuItem
                  disabled={order.first}
                  testId={`installed-move-up-${row.id}`}
                  onSelect={() => {
                    close()
                    order.move(-1)
                  }}
                >
                  Move Up
                </MenuItem>
                <MenuItem
                  disabled={order.last}
                  testId={`installed-move-down-${row.id}`}
                  onSelect={() => {
                    close()
                    order.move(1)
                  }}
                >
                  Move Down
                </MenuItem>
              </>
            )}
            <MenuItem
              danger
              testId={`extension-remove-${row.id}`}
              onSelect={() => {
                close()
                onRemove(row)
              }}
            >
              Remove
            </MenuItem>
          </>
        )}
      </MoreMenu>
    </>
  )

  return (
    <Row
      icon={icon}
      title={row.name}
      meta={meta}
      href={href}
      onPress={onOpen}
      end={end}
      current={dropHere}
      testId={`extension-row-${row.id}`}
    />
  )
}
