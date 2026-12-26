import { useEffect, useRef, useState } from 'react'

const isField = (target: EventTarget | null) => target instanceof HTMLElement && target.matches('input, textarea')

/** A picture pasted, or let go anywhere over the window, while `on`. True while one is being carried over it. */
export function useGiven(on: boolean, take: (file: File) => void): boolean {
  const [over, setOver] = useState(false)
  const latest = useRef(take)
  latest.current = take
  useEffect(() => {
    if (!on) return
    const onPaste = (event: ClipboardEvent) => {
      const given = event.clipboardData
      // Some programs copy words as a picture of them too. In a field, the words are what was meant.
      if (!given || (isField(event.target) && given.getData('text/plain').trim())) return
      const picture = [...given.files].find(file => file.type.startsWith('image/') || file.type === 'application/pdf')
      if (!picture) return
      event.preventDefault()
      latest.current(picture)
    }
    const carries = (event: DragEvent) => Boolean(event.dataTransfer?.types.includes('Files'))
    const onOver = (event: DragEvent) => {
      if (!carries(event)) return
      event.preventDefault()
      setOver(true)
    }
    // Between two parts of the page there is somewhere it goes to. Out of the window there is not.
    const onLeave = (event: DragEvent) => { if (!event.relatedTarget) setOver(false) }
    const onDrop = (event: DragEvent) => {
      if (!carries(event)) return
      event.preventDefault()
      setOver(false)
      const file = event.dataTransfer!.files[0]
      if (file) latest.current(file)
    }
    window.addEventListener('paste', onPaste)
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      setOver(false)
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [on])
  return over
}
