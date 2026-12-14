import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { Part } from '../../slots/Part'
import { Button } from '../action'
import { useOverlayPresence } from '../overlayPresence'
import { lockBodyScroll } from './scrollLock'
import './dialog.css'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',')

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
  return candidates.filter(el => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') return false
    if (el.closest('[inert]')) return false
    return true
  })
}

function setBackgroundInert(portalEl: HTMLElement): () => void {
  const siblings = Array.from(document.body.children).filter(
    (node): node is HTMLElement => node instanceof HTMLElement && node !== portalEl,
  )

  const snapshots = siblings.map(el => ({
    el,
    hadInert: el.hasAttribute('inert'),
    prevAriaHidden: el.getAttribute('aria-hidden'),
  }))

  for (const { el } of snapshots) {
    el.setAttribute('inert', '')
    if ('inert' in el) {
      ;(el as HTMLElement & { inert: boolean }).inert = true
    }
    el.setAttribute('aria-hidden', 'true')
  }

  return () => {
    for (const { el, hadInert, prevAriaHidden } of snapshots) {
      if (!hadInert) {
        el.removeAttribute('inert')
        if ('inert' in el) {
          ;(el as HTMLElement & { inert: boolean }).inert = false
        }
      }
      if (prevAriaHidden === null) {
        el.removeAttribute('aria-hidden')
      } else {
        el.setAttribute('aria-hidden', prevAriaHidden)
      }
    }
  }
}

export interface DialogProps {
  open: boolean
  title: string
  onClose: () => void
  /** Required dialog: hides the close button and ignores Escape and backdrop clicks. */
  required?: boolean
  initialFocusRef?: RefObject<HTMLElement | null>
  testId?: string
  describedById?: string
  /** Sign In only: the CRT flash that spreads open, and the same motion in reverse. */
  motion?: 'default' | 'crt'
  children: ReactNode
}

export function Dialog({
  open,
  title,
  onClose,
  required = false,
  initialFocusRef,
  testId = 'site-dialog',
  describedById,
  motion = 'default',
  children,
}: DialogProps) {
  const titleId = useId()
  const portalRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const crt = motion === 'crt'
  const presence = useOverlayPresence<HTMLDivElement>(open, crt ? 520 : undefined)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const requiredRef = useRef(required)
  requiredRef.current = required

  useEffect(() => {
    if (!open) return

    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const unlockScroll = lockBodyScroll()
    const restoreInert = portalRef.current ? setBackgroundInert(portalRef.current) : () => {}

    const focusInitial = () => {
      const target = initialFocusRef?.current
      if (target && target.isConnected) {
        target.focus()
        return
      }
      const container = dialogRef.current
      if (!container) return
      const focusables = getFocusableElements(container)
      if (focusables[0]) {
        focusables[0].focus()
      } else {
        container.focus()
      }
    }

    focusInitial()

    const handleKeyDown = (event: KeyboardEvent) => {
      const container = dialogRef.current
      if (!container) return

      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        if (!requiredRef.current) onCloseRef.current()
        return
      }

      if (event.key === 'Tab') {
        const focusables = getFocusableElements(container)
        if (focusables.length === 0) {
          event.preventDefault()
          container.focus()
          return
        }
        const first = focusables[0]!
        const last = focusables[focusables.length - 1]!
        const active = document.activeElement as HTMLElement | null

        if (event.shiftKey) {
          if (!active || !container.contains(active) || active === first) {
            event.preventDefault()
            last.focus()
          }
        } else {
          if (!active || !container.contains(active) || active === last) {
            event.preventDefault()
            first.focus()
          }
        }
      }
    }

    const handleFocusIn = (event: FocusEvent) => {
      const container = dialogRef.current
      if (!container) return
      const target = event.target as Node | null
      if (target && !container.contains(target)) {
        const focusables = getFocusableElements(container)
        if (focusables[0]) {
          focusables[0].focus()
        } else {
          container.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown, true)
    document.addEventListener('focusin', handleFocusIn)

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      document.removeEventListener('focusin', handleFocusIn)
      restoreInert()
      unlockScroll()
      if (prevFocus && prevFocus.isConnected) {
        prevFocus.focus()
      }
    }
  }, [open, initialFocusRef])

  if (!presence.present || typeof document === 'undefined') return null

  const panel = (
    <div
      ref={node => {
        dialogRef.current = node
        presence.setNode(node)
      }}
      className={crt ? 'sx-dialog sx-dialog-crt' : 'sx-dialog'}
      data-state={presence.state}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={describedById}
      tabIndex={-1}
      data-testid={testId}
      data-dialog-scroll-allow="true"
      onAnimationEnd={presence.onAnimationEnd}
    >
      <Part id="ui.dialog@1" model={{ open, title }} className="sx-part-token-scope sx-dialog-inner">
        <div className="sx-dialog-head">
          <h2 id={titleId} className="sx-dialog-title">
            {title}
          </h2>
          {!required && (
            <button
              type="button"
              className="sx-icon-btn sx-dialog-close"
              aria-label="Close"
              onClick={onClose}
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
        {children}
      </Part>
      {crt && <span className="sx-dialog-crt-flash" aria-hidden="true" />}
    </div>
  )

  return createPortal(
    <div
      ref={portalRef}
      className={crt ? 'sx-dialog-backdrop sx-dialog-crt-backdrop' : 'sx-dialog-backdrop'}
      data-state={presence.state}
      data-sx-dialog-portal="true"
      data-sx-portal="true"
      data-testid={`${testId}-backdrop`}
      onMouseDown={event => {
        if (event.target === event.currentTarget && open && !required) {
          onClose()
        }
      }}
    >
      {crt ? (
        <div className="sx-dialog-crt-stage">
          <span className="sx-dialog-crt-beam" aria-hidden="true" />
          {panel}
        </div>
      ) : (
        panel
      )}
    </div>,
    document.body,
  )
}

export interface ConfirmDialogProps {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  confirmTone?: 'default' | 'danger'
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
  testId?: string
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  confirmTone = 'default',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  testId = 'settings-confirm-dialog',
}: ConfirmDialogProps) {
  const descId = useId()
  const cancelBtnRef = useRef<HTMLButtonElement>(null)

  return (
    <Dialog
      open={open}
      title={title}
      onClose={onCancel}
      initialFocusRef={cancelBtnRef}
      describedById={descId}
      testId={testId}
    >
      <p id={descId} className="sx-dialog-body">
        {body}
      </p>
      <div className="sx-dialog-actions">
        <Button
          ref={cancelBtnRef}
          variant="quiet"
          data-testid={`${testId}-cancel`}
          onClick={onCancel}
        >
          {cancelLabel}
        </Button>
        <Button
          variant={confirmTone === 'danger' ? 'danger-outline' : 'outline'}
          data-testid={`${testId}-confirm`}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}
