import { useEffect, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowLeft, Plus } from 'lucide-react'
import { Button, IconButton } from '../ui/action'
import type { RouteState } from '../frame/routeState'
import type { SiteMenuModel } from '../frame/SiteMenu'
import { SiteMenu } from '../frame/SiteMenu'
import { AI_CHOICES } from './ai'
import { openCreate } from './createSheetState'
import { readCreateReturn } from './returnPath'
import { usePrefersReducedMotion } from './useMedia'
import './create.css'

/** How long each face of the Create button shows before it slides to the other. */
const FACE_MS = { word: 3200, ais: 2600 } as const
type Face = keyof typeof FACE_MS

const slide = {
  initial: { x: 22, opacity: 0 },
  animate: { x: 0, opacity: 1 },
  exit: { x: -22, opacity: 0 },
  transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const },
}

/**
 * The way into Create from the top bar. It says "Create", then slides over to the three AIs it works
 * with, and back. It opens the Create pop-up over the page the learner is on.
 */
export function CreateOpenButton() {
  const reduced = usePrefersReducedMotion()
  const [face, setFace] = useState<Face>('word')

  useEffect(() => {
    setFace('word')
    if (reduced) return
    let timer = 0
    const schedule = (shown: Face) => {
      timer = window.setTimeout(() => {
        // A hidden tab waits, so the swap is never spent where nobody can see it.
        if (document.visibilityState === 'hidden') {
          schedule(shown)
          return
        }
        const next: Face = shown === 'word' ? 'ais' : 'word'
        setFace(next)
        schedule(next)
      }, FACE_MS[shown])
    }
    schedule('word')
    return () => window.clearTimeout(timer)
  }, [reduced])

  return (
    <button
      type="button"
      className="sx-create-open sx-pressable"
      data-testid="create-open"
      data-face={face}
      aria-label="Create: make a course with ChatGPT, Gemini or Claude"
      onClick={() => openCreate('top-bar')}
    >
      <span className="sx-create-open-ring" aria-hidden="true" />
      <span className="sx-create-open-fill" aria-hidden="true" />
      <span className="sx-create-open-plus" aria-hidden="true">
        <Plus size={14} strokeWidth={2.6} />
      </span>
      <span className="sx-create-open-face" aria-hidden="true">
        <AnimatePresence initial={false} mode="popLayout">
          {face === 'word' ? (
            <m.span key="word" className="sx-create-open-word" {...slide}>
              Create
            </m.span>
          ) : (
            <m.span key="ais" className="sx-create-open-ais" {...slide}>
              {AI_CHOICES.map((choice, index) => (
                <m.img
                  key={choice.id}
                  src={choice.mark}
                  alt=""
                  width={24}
                  height={24}
                  draggable={false}
                  initial={{ x: 14, scale: 0.6, opacity: 0 }}
                  animate={{ x: 0, scale: 1, opacity: 1 }}
                  transition={{ duration: 0.38, delay: 0.06 + index * 0.07, ease: [0.22, 1, 0.36, 1] }}
                />
              ))}
            </m.span>
          )}
        </AnimatePresence>
      </span>
    </button>
  )
}

export function CreateDeskNav({ onNavigate }: { onNavigate: (path: string) => void }) {
  const back = readCreateReturn()
  return (
    <div className="sx-create-desk-nav">
      <Button
        variant="outline"
        className="sx-back-bubble"
        aria-label={`Back to ${back.label}`}
        data-testid="create-back"
        onClick={() => onNavigate(back.path)}
      >
        <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
        <span className="sx-back-bubble-label">{back.label}</span>
      </Button>
    </div>
  )
}

export function CreatePhoneBar({
  route,
  onNavigate,
  menu,
}: {
  route: RouteState
  onNavigate: (path: string) => void
  menu?: SiteMenuModel
}) {
  const back = readCreateReturn()
  return (
    <div className="sx-phone-header-shell" data-testid="phone-top-bar">
      <header className="sx-phone-top-bar">
        <IconButton className="sx-phone-back-btn" aria-label={`Back to ${back.label}`} onClick={() => onNavigate(back.path)}>
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
        </IconButton>
        <span className="sx-phone-top-title">
          Syntax <span className="sx-create-trail sx-mark-rainbow">Create</span>
        </span>
        {menu && <SiteMenu {...menu} onNavigate={onNavigate} path={route.cleanPath} placement="phone" />}
      </header>
    </div>
  )
}
