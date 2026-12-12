import { useEffect, useRef } from 'react'
import { copyText } from '../core/copyText'
import { logInfo, logWarn } from '../core/log'

// Shown when the browser will not copy for us. The words stay selected so a long-press can copy them.
export function HeldMessage({
  text,
  say,
}: {
  text: string
  say: string
}) {
  const box = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    el.focus()
    el.select()
  }, [text])

  return (
    <div className="sx-create-held" role="status">
      <p>{say}</p>
      <textarea ref={box} readOnly value={text} aria-label="Message to copy" />
      <button
        type="button"
        className="sx-create-key"
        data-testid="create-copy-this"
        onClick={() => {
          void copyText(text, 'create').then(result => {
            if (result === 'copied') {
              logInfo('create', 'create.message_copied', 'Copied the message from the page.', { length: text.length })
              box.current?.select()
              return
            }
            logWarn('create', 'create.copy_refused', 'The browser did not copy the message.', { length: text.length })
          })
        }}
      >
        Copy This
      </button>
    </div>
  )
}
