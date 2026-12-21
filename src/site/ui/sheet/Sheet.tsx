import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { LayoutGroup, m } from 'framer-motion'
import { X } from 'lucide-react'
import { Drawer } from 'vaul'
import { Part } from '../../slots/Part'
import { usePhone, usePrefersReducedMotion } from '../useMedia'
import './sheet.css'

export interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  testId?: string
  backdropTestId?: string
  /**
   * On a desk: 'reading' for a sheet of words, 'wide' for a whole screen's worth, 'gallery' for wide collections like
   * Accolades, and 'side' for one that slides out from the right edge, as tall as the window.
   */
  width?: 'normal' | 'reading' | 'wide' | 'gallery' | 'side'
  /** For a sheet whose choices show on the page behind it: it stands aside and the page stays bright. */
  aside?: boolean
  /** What has focus as it opens. Otherwise the sheet itself, so no button looks chosen. */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** Its keys, the main one last. They stay in view at the foot while what is over them scrolls. */
  footer?: ReactNode
  /**
   * For a sheet whose inside changes size while it is open (a list that becomes steps): it eases to its new size
   * instead of jumping. Only transforms move, so what is inside is never stretched. Its inside marks the moment with a
   * `layout` motion element of its own (ConnectPanel does).
   */
  resizes?: boolean
  /** Buttons in the head, just before its X, drawn as the same round button. */
  headActions?: ReactNode
  children: ReactNode
}

/** How a resizing sheet eases to its new size: the pop-ups' own pace. */
const RESIZE = { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const }
const RESIZE_CSS = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)'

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
  resizes = false,
  headActions,
  children,
}: SheetProps) {
  const isPhone = usePhone()
  // Held as state: the phone sheet is drawn a moment after the sheet opens, and the slide starts watching it then.
  const [phoneSheet, setPhoneSheet] = useState<HTMLDivElement | null>(null)
  useSlideToNewSize(isPhone && resizes && open ? phoneSheet : null)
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
    // Still off screen as it slides in: without this the browser scrolls it into view and there is no slide.
    initialFocusRef.current.focus({ preventScroll: true })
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
            ref={setPhoneSheet}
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
                {headActions}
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
        <div className="sx-sheet-dialog-wrap" data-state={open ? 'open' : 'closed'} data-aside={aside || undefined} data-side={width === 'side' || undefined}>
          {/* One layout group, so a change deep inside a resizing window measures the window too. */}
          <LayoutGroup>
            <Dialog.Content
              asChild
              data-width={width}
              data-testid={testId}
              data-sheet-mode="desk"
              onOpenAutoFocus={focusFirst}
              data-sx-portal="true"
            >
              {/* Resizing, the window is a layout box and its lining one too, so the lining's words keep their size. */}
              <m.div className="sx-sheet-dialog" data-resizes={resizes || undefined} layout={resizes} transition={resizes ? { layout: RESIZE } : undefined}>
                <Lining resizes={resizes}>
                  <Part
                    id="ui.sheet@1"
                    model={{ open, title, isPhone: false }}
                    className="sx-part-token-scope sx-sheet-body"
                  >
                    <div className="sx-sheet-head">
                      <Dialog.Title className="sx-sheet-title">{title}</Dialog.Title>
                      {headActions}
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
                </Lining>
              </m.div>
            </Dialog.Content>
          </LayoutGroup>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Inside a resizing window: it only moves and is never scaled, so the words keep their true size while the window eases. */
function Lining({ resizes, children }: { resizes: boolean; children: ReactNode }) {
  if (!resizes) return <>{children}</>
  return (
    <m.div className="sx-sheet-lining" layout="position" transition={{ layout: RESIZE }}>
      {children}
    </m.div>
  )
}

/**
 * A phone sheet that changes size slides to its new top edge instead of jumping. It stands on the bottom of the screen
 * and draws its own colour below itself, so it is only moved, never stretched: the moment it changes size it is put
 * back where its top was, then slides there. Not while a finger drags it, and not with reduced motion.
 */
function useSlideToNewSize(sheet: HTMLDivElement | null) {
  const still = usePrefersReducedMotion()
  useEffect(() => {
    if (still || !sheet || typeof ResizeObserver === 'undefined') return
    let height = -1
    let settle = 0
    const watch = new ResizeObserver(([entry]) => {
      const next = entry?.borderBoxSize?.[0]?.blockSize ?? sheet.offsetHeight
      const grew = height < 0 ? 0 : next - height
      height = next
      if (Math.abs(grew) < 1 || sheet.classList.contains('vaul-dragging')) return
      sheet.style.transition = 'none'
      sheet.style.transform = `translate3d(0, ${grew}px, 0)`
      // The browser takes the starting place before the slide is asked for.
      void getComputedStyle(sheet).transform
      sheet.style.transition = RESIZE_CSS
      sheet.style.transform = 'translate3d(0, 0, 0)'
      window.clearTimeout(settle)
      settle = window.setTimeout(() => {
        sheet.style.transition = ''
      }, 320)
    })
    watch.observe(sheet)
    return () => {
      watch.disconnect()
      window.clearTimeout(settle)
    }
  }, [still, sheet])
}
