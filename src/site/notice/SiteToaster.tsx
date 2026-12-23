import { createPortal } from 'react-dom'
import { Toaster } from 'sonner'
import { useShownTheme } from '../core/theme/colorMode'
import './notice.css'
import { memo } from 'react'

/**
 * Notices are Sonner's own toasts (owner, 2026-12-09: "I do like their design"): its card, icons, entry, stacking,
 * swipe to close and pause on hover, themed with the site's font, colours and light or dark mode (notice.css).
 * They stand beside the page, not in it, so they still show and speak while a pop-up covers the page.
 * `foot`: where a page has its keys at its top, they stand at its bottom right instead, and over this much on a phone.
 * Top right under the bar, lined up with the content's right edge; on a phone, across the top under the bar.
 */
export const SiteToaster = memo(function SiteToaster({ lesson = false, foot }: { lesson?: boolean; foot?: string }) {
  const theme = useShownTheme()
  return createPortal(
    <div data-over-popups><Toaster
      position={foot ? 'bottom-right' : lesson ? 'top-center' : 'top-right'}
      theme={theme}
      offset={foot ? { bottom: '28px', right: '28px' } : {
        top: 'calc(var(--sx-bar-height) + 10px)',
        right: 'max(var(--sx-gutter), calc((100vw - var(--sx-content-max)) / 2))',
      }}
      mobileOffset={{ top: 'calc(var(--sx-phone-bar-height) + 8px)', bottom: foot, left: 'var(--sx-gutter)', right: 'var(--sx-gutter)' }}
      gap={10}
      visibleToasts={lesson ? 1 : 3}
      closeButton
      // Left out, it asks the page for its direction at every render, which has the whole page's styles worked out.
      dir="ltr"
      containerAriaLabel="Notices"
      className={lesson ? 'sx-toaster sx-lesson-toaster' : 'sx-toaster'}
      toastOptions={{ closeButtonAriaLabel: 'Close', className: 'sx-toast' }}
    /></div>,
    document.body,
  )
})
