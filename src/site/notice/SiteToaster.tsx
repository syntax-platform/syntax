import { Toaster } from 'sonner'
import { X } from 'lucide-react'
import './notice.css'

const CLOSE_ICON = <X size={14} strokeWidth={2.2} aria-hidden="true" />

/**
 * Where notices appear: top right under the bar on a desk, full width under
 * the bar on a phone. Sonner keeps the stacking, swipe to close, pause on
 * hover and the polite live region; the look is ours (notice.css).
 */
export function SiteToaster() {
  return (
    <Toaster
      position="top-right"
      offset={{ top: 'calc(var(--sx-bar-height) + 12px)', right: 'max(var(--sx-gutter), calc((100vw - var(--sx-content-max)) / 2))' }}
      mobileOffset={{ top: 'calc(var(--sx-phone-bar-height) + 8px)', left: 'var(--sx-gutter)', right: 'max(var(--sx-gutter), calc((100vw - var(--sx-content-max)) / 2))' }}
      gap={8}
      visibleToasts={3}
      closeButton
      containerAriaLabel="Notices"
      icons={{ close: CLOSE_ICON }}
      className="sx-toaster"
      toastOptions={{
        unstyled: true,
        closeButtonAriaLabel: 'Close',
        classNames: {
          toast: 'sx-toast',
          content: 'sx-toast-content',
          title: 'sx-toast-text',
          actionButton: 'sx-toast-action sx-pressable',
          closeButton: 'sx-toast-close sx-pressable',
        },
      }}
    />
  )
}
