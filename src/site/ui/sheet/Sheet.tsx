import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { Drawer } from 'vaul'
import { Part } from '../../slots/Part'
import { usePhone } from '../useMedia'
import './sheet.css'

export interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  testId?: string
  backdropTestId?: string
  /** On a desk: 'reading' for a sheet of words, 'wide' for a whole screen's worth, 'gallery' for wide collections like Accolades. */
  width?: 'normal' | 'reading' | 'wide' | 'gallery'
  /** For a sheet whose choices show on the page behind it: it stands aside and the page stays bright. */
  aside?: boolean
  /** What has focus as it opens. Otherwise the sheet itself, so no button looks chosen. */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** Its keys, the main one last. They stay in view at the foot while what is over them scrolls. */
  footer?: ReactNode
  children: ReactNode
}

/** Open sheets, oldest first. */
const openSheets: object[] = []

export function Sheet({
  open,
  onClose,
  title,
  description,
  testId,
  backdropTestId,
  width = 'normal',
  aside = false,
  initialFocusRef,
  footer,
  children,
}: SheetProps) {
  const isPhone = usePhone()
  const prevFocusRef = useRef<HTMLElement | null>(null)
  const wasOpenRef = useRef(false)

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      prevFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
    } else if (!open && wasOpenRef.current) {
      const target = prevFocusRef.current
      prevFocusRef.current = null
      if (target && target.isConnected) {
        requestAnimationFrame(() => {
          if (target.isConnected && document.activeElement !== target) {
            target.focus()
          }
        })
      }
    }
    wasOpenRef.current = open
  }, [open])

  // Also listen on window for Escape so both document- and window-level Escape closes the sheet.
  // Only the sheet opened last closes, so Escape in a sheet opened from another sheet leaves the
  // first one open.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!open) return
    const token = {}
    openSheets.push(token)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && openSheets[openSheets.length - 1] === token) {
        event.preventDefault()
        closeRef.current()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      openSheets.splice(openSheets.indexOf(token), 1)
    }
  }, [open])

  const focusFirst = (event: Event) => {
    if (!initialFocusRef?.current) return
    event.preventDefault()
    initialFocusRef.current.focus()
  }

  // The phone sheet does not move focus in by itself, so Tab could walk out of it onto the page behind. Focus goes to
  // the chosen control, or to the sheet itself, and the sheet's focus trap then keeps Tab inside.
  const focusIn = (event: Event) => {
    event.preventDefault()
    const target = initialFocusRef?.current ?? (event.currentTarget as HTMLElement | null)
    target?.focus({ preventScroll: true })
  }

  if (isPhone) {
    return (
      <Drawer.Root
        open={open}
        onOpenChange={next => {
          if (!next) onClose()
        }}
        direction="bottom"
        dismissible={true}
        closeThreshold={0.25}
        modal={true}
        repositionInputs={true}
        shouldScaleBackground={false}
      >
        <Drawer.Portal>
          <Drawer.Overlay className="sx-sheet-overlay" data-aside={aside || undefined} data-testid={backdropTestId} />
          <Drawer.Content
            className="sx-sheet-content"
            data-aside={aside || undefined}
            data-testid={testId}
            data-sheet-mode="phone"
            onOpenAutoFocus={focusIn}
            data-sx-portal="true"
          >
            <div className="sx-sheet-handle-row">
              <Drawer.Handle className="sx-sheet-handle" data-testid="sheet-handle" />
            </div>
            <Part
              id="ui.sheet@1"
              model={{ open, title, isPhone: true }}
              className="sx-part-token-scope sx-sheet-inner"
            >
              <div className="sx-sheet-head">
                <Drawer.Title className="sx-sheet-title">{title}</Drawer.Title>
                <button
                  type="button"
                  className="sx-icon-btn sx-sheet-close"
                  aria-label="Close"
                  onClick={onClose}
                >
                  <X size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
              <Drawer.Description className="sx-sheet-sr-only">
                {description ?? title}
              </Drawer.Description>
              <div className="sx-sheet-body">{children}</div>
              {footer && <div className="sx-sheet-foot">{footer}</div>}
            </Part>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    )
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={next => {
        if (!next) onClose()
      }}
      modal={true}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="sx-sheet-overlay" data-aside={aside || undefined} data-testid={backdropTestId} />
        {/* The wrap is what Radix waits for on closing, so it has an exit of its own (sheet.css). */}
        <div className="sx-sheet-dialog-wrap" data-state={open ? 'open' : 'closed'} data-aside={aside || undefined}>
          <Dialog.Content
            className="sx-sheet-dialog"
            data-width={width}
            data-testid={testId}
            data-sheet-mode="desk"
            onOpenAutoFocus={focusFirst}
            data-sx-portal="true"
          >
            <Part
              id="ui.sheet@1"
              model={{ open, title, isPhone: false }}
              className="sx-part-token-scope sx-sheet-body"
            >
              <div className="sx-sheet-head">
                <Dialog.Title className="sx-sheet-title">{title}</Dialog.Title>
                <button
                  type="button"
                  className="sx-icon-btn sx-sheet-close"
                  aria-label="Close"
                  onClick={onClose}
                >
                  <X size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
              <Dialog.Description className="sx-sheet-sr-only">
                {description ?? title}
              </Dialog.Description>
              <div className="sx-sheet-body">{children}</div>
              {footer && <div className="sx-sheet-foot">{footer}</div>}
            </Part>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
