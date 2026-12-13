import { useEffect, useState } from 'react'
import { Toaster } from 'sonner'
import './notice.css'

type DocTheme = 'light' | 'dark'

function readDocTheme(): DocTheme {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

/** The site's resolved light or dark mode, read from <html data-theme> and kept current. */
function useDocumentTheme(): DocTheme {
  const [theme, setTheme] = useState<DocTheme>(readDocTheme)
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(readDocTheme()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])
  return theme
}

/**
 * Notices are Sonner's own toasts (owner, 2026-12-09: "I do like their design"): its card, icons, entry, stacking,
 * swipe to close and pause on hover, themed with the site's font, colours and light or dark mode (notice.css).
 * Top right under the bar, lined up with the content's right edge; on a phone, across the top under the bar.
 */
export function SiteToaster({ lesson = false }: { lesson?: boolean }) {
  const theme = useDocumentTheme()
  return (
    <Toaster
      position={lesson ? 'top-center' : 'top-right'}
      theme={theme}
      offset={{
        top: 'calc(var(--sx-bar-height) + 10px)',
        right: 'max(var(--sx-gutter), calc((100vw - var(--sx-content-max)) / 2))',
      }}
      mobileOffset={{ top: 'calc(var(--sx-phone-bar-height) + 8px)', left: 'var(--sx-gutter)', right: 'var(--sx-gutter)' }}
      gap={10}
      visibleToasts={lesson ? 1 : 3}
      closeButton
      containerAriaLabel="Notices"
      className={lesson ? 'sx-toaster sx-lesson-toaster' : 'sx-toaster'}
      toastOptions={{ closeButtonAriaLabel: 'Close', className: 'sx-toast' }}
    />
  )
}
