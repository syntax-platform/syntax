import { useEffect, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, BookOpen, Sparkles, Wand2 } from 'lucide-react'
import { logInfo } from '../core/log'
import { Sheet } from '../ui/sheet'
import { Key } from '../ui/key'
import { CONNECT_LEAD, CONNECT_TITLE, ConnectPanel } from './connect/ConnectPanel'
import { closeCreate, type CreateSheetRequest } from './createSheetState'
import './create.css'

/** What Syntax Create helps with, on the first page. */
const CAN_DO = [
  { icon: BookOpen, text: 'Make your own course on anything you are learning.' },
  { icon: Wand2, text: 'Your AI writes the lessons. Syntax makes them playable.' },
  { icon: Sparkles, text: 'It lands in your Library, ready to start.' },
] as const

/**
 * The Create pop-up (owner, 2026-12-13): first what Syntax Create does, then Next slides over to how
 * to connect your AI. A centred box on a desk, a sheet from the bottom on a phone.
 */
export function CreateSheet({ request }: { request: CreateSheetRequest | null }) {
  const reduced = useReducedMotion()
  const [page, setPage] = useState<0 | 1>(0)
  // Every opening starts on the first page.
  useEffect(() => {
    if (request) setPage(0)
  }, [request])

  const forward = page === 1
  const slide = reduced
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, x: forward ? 48 : -48 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: forward ? -48 : 48 },
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
      }

  return (
    <Sheet
      open={request !== null}
      onClose={closeCreate}
      title={CONNECT_TITLE}
      description={page === 0 ? 'Just one extra step, and you can make your own courses.' : CONNECT_LEAD}
      testId="create-sheet"
    >
      {request && (
        <div className="sx-create-pages" data-page={page}>
          <AnimatePresence mode="wait" initial={false}>
            {page === 0 ? (
              <m.div key="what" className="sx-create-what" data-testid="create-what" {...slide}>
                <ul className="sx-create-what-list">
                  {CAN_DO.map(({ icon: Icon, text }) => (
                    <li key={text} className="sx-create-what-item">
                      <span className="sx-create-what-icon" aria-hidden="true">
                        <Icon size={20} strokeWidth={2.2} />
                      </span>
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
                <Key
                  width="full"
                  data-testid="create-next"
                  onClick={() => {
                    logInfo('create', 'create.next', 'Went on to connecting an AI.')
                    setPage(1)
                  }}
                >
                  <span>Next</span>
                  <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
                </Key>
              </m.div>
            ) : (
              <m.div key="connect" data-testid="create-connect" {...slide}>
                <ConnectPanel topic={request.topic} />
                <div className="sx-create-pages-back">
                  <Key tone="quiet" size="small" width="words" data-testid="create-sheet-back" onClick={() => setPage(0)}>
                    <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
                    <span>Back</span>
                  </Key>
                </div>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </Sheet>
  )
}
