import { toast } from 'sonner'
import { logInfo } from '../core/log'

/**
 * The site's one way to show a notice (map section 2): a short line, at most
 * one action ("Undo", "Start", "Try Again"), closing by itself. Built on
 * Sonner; the look lives in notice.css and the host in SiteToaster.
 */
interface NoticeAction {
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
  /** What it takes back is large, such as several courses deleted, so there is longer to press it. */
  long?: boolean
}

/** The mark before the line: none for a plain note, a check when something is done, a warning when it went wrong. */
type NoticeTone = 'info' | 'success' | 'error'

/** A notice with an action stays longer, so there is time to press it. */
const NOTICE_MS = 4000
const NOTICE_WITH_ACTION_MS = 6000
const NOTICE_LONG_MS = 15_000

export function notify(message: string, options: NoticeOptions = {}): string | number {
  const { action, id, source, testId = 'site-notice', tone = 'info', long = false } = options
  logInfo('notice', 'notice.shown', message, {
    ...(source ? { source } : {}),
    ...(action ? { action: action.label } : {}),
    tone,
  })
  // One notice at a time (map section 2): the last one gives way to the new one.
  if (!id) toast.dismiss()
  const show = tone === 'success' ? toast.success : tone === 'error' ? toast.error : toast
  return show(message, {
    id,
    testId,
    duration: long ? NOTICE_LONG_MS : action ? NOTICE_WITH_ACTION_MS : NOTICE_MS,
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
