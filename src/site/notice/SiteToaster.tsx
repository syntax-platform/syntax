import { Toaster } from 'sonner'
import { X } from 'lucide-react'
import './notice.css'

const CLOSE_ICON = <X size={14} strokeWidth={2.4} aria-hidden="true" />

/**
 * Where notices appear: top centre, just under the bar, on every screen (owner, 2026-12-09: "at the top, I like
 * them there"). Sonner keeps the stacking, swipe to close, pause on hover and the polite live region; the look is
 * ours (notice.css): a dark capsule with a tone mark, one action and a close button.
 */
export function SiteToaster() {
  return (
    <Toaster
      position="top-center"
      offset={{ top: 'calc(var(--sx-bar-height) + 10px)' }}
      mobileOffset={{ top: 'calc(var(--sx-phone-bar-height) + 8px)', left: 'var(--sx-gutter)', right: 'var(--sx-gutter)' }}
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
          icon: 'sx-toast-icon',
          content: 'sx-toast-content',
          title: 'sx-toast-text',
          actionButton: 'sx-toast-action sx-pressable',
          closeButton: 'sx-toast-close sx-pressable',
        },
      }}
    />
  )
}
