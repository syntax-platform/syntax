import { createElement } from 'react'
import { toast } from 'sonner'
import { Check, Info, TriangleAlert } from 'lucide-react'
import { logInfo } from '../log'

/**
 * The site's one way to show a notice (map section 2): a short line, at most
 * one action ("Undo", "Start", "Try Again"), closing by itself. Built on
 * Sonner; the look lives in notice.css and the host in SiteToaster.
 */
export interface NoticeAction {
  label: string
  onPress: () => void
}

export interface NoticeOptions {
  action?: NoticeAction
  /** Same id replaces the notice in place instead of stacking a new one. */
  id?: string
  /** Where the notice came from, for the log line ("search", "home-lead"). */
  source?: string
  /** Test id on the notice; defaults to "site-notice". */
  testId?: string
  /** The small mark before the line: a plain note, something done, or something that went wrong. */
  tone?: NoticeTone
}

export type NoticeTone = 'info' | 'success' | 'error'

const TONE_ICONS = { info: Info, success: Check, error: TriangleAlert } as const

/** A notice with an action stays longer, so there is time to press it. */
export const NOTICE_MS = 4000
export const NOTICE_WITH_ACTION_MS = 6000

export function notify(message: string, options: NoticeOptions = {}): string | number {
  const { action, id, source, testId = 'site-notice', tone = 'info' } = options
  logInfo('notice', 'notice.shown', message, {
    ...(source ? { source } : {}),
    ...(action ? { action: action.label } : {}),
    tone,
  })
  // One notice at a time (map section 2): the last one gives way to the new one.
  if (!id) toast.dismiss()
  return toast(message, {
    id,
    testId,
    icon: createElement(TONE_ICONS[tone], { size: 16, strokeWidth: 2.4, 'aria-hidden': true }),
    className: `sx-toast-${tone}`,
    duration: action ? NOTICE_WITH_ACTION_MS : NOTICE_MS,
    action: action
      ? {
          label: action.label,
          onClick: () => {
            logInfo('notice', 'notice.action_pressed', `Pressed "${action.label}" on a notice.`, {
              message,
              action: action.label,
              ...(source ? { source } : {}),
            })
            action.onPress()
          },
        }
      : undefined,
  })
}

export function dismissNotice(id?: string | number): void {
  toast.dismiss(id)
}
