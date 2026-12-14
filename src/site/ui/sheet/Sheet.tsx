import { useEffect, useRef, useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { Drawer } from 'vaul'
import { Part } from '../../slots/Part'
import './sheet.css'

export interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  testId?: string
  backdropTestId?: string
  /** On a desk: 'wide' for a sheet that holds a whole screen's worth, 'gallery' for wide collections like Accolades. */
  width?: 'normal' | 'wide' | 'gallery'
  children: ReactNode
}

function readIsPhoneViewport(): boolean {
  if (typeof window === 'undefined') return false
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(max-width: 639px)').matches
  }
  return window.innerWidth < 640
}

function useIsPhoneViewport(): boolean {
  const [isPhone, setIsPhone] = useState<boolean>(readIsPhoneViewport)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 639px)')
    const sync = () => setIsPhone(mq.matches)
    sync()
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync)
      return () => mq.removeEventListener('change', sync)
    }
    mq.addListener(sync)
    return () => mq.removeListener(sync)
  }, [])

  return isPhone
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
  children,
}: SheetProps) {
  const isPhone = useIsPhoneViewport()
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
          <Drawer.Overlay className="sx-sheet-overlay" data-testid={backdropTestId} />
          <Drawer.Content
            className="sx-sheet-content"
            data-testid={testId}
            data-sheet-mode="phone"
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
        <Dialog.Overlay className="sx-sheet-overlay" data-testid={backdropTestId} />
        <div className="sx-sheet-dialog-wrap">
          <Dialog.Content
            className="sx-sheet-dialog"
            data-width={width}
            data-testid={testId}
            data-sheet-mode="desk"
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
            </Part>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
