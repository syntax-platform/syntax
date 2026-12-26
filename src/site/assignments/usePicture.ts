import { useEffect, useState } from 'react'
import { readPicture } from './store'

/** An address for a picture while it is on screen. */
export function useBlobAddress(blob: Blob | null): string | null {
  const [address, setAddress] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) return setAddress(null)
    const url = URL.createObjectURL(blob)
    setAddress(url)
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return address
}

/** Pictures that have an address now. One stays a moment after it leaves the screen, since the next question is often in the same one. */
const ready = new Map<string, { address: string; users: number }>()
const STAYS_MS = 2000
function tidy(id: string) {
  window.setTimeout(() => {
    const one = ready.get(id)
    if (!one || one.users) return
    ready.delete(id)
    URL.revokeObjectURL(one.address)
  }, STAYS_MS)
}
/** Reads a picture and has it drawn once, so that it is there in the first frame it is asked for. False: it is not on this device. */
export async function readyFor(id: string): Promise<boolean> {
  if (ready.has(id)) return true
  const blob = await readPicture(id).catch(() => null)
  if (!blob) return false
  if (ready.has(id)) return true
  const address = URL.createObjectURL(blob)
  ready.set(id, { address, users: 0 })
  tidy(id)
  const image = new Image()
  image.src = address
  await image.decode().catch(() => undefined)
  return true
}

/** The picture of a question. `missing` once it is known not to be there. */
export function usePicture(id: string | null): { address: string | null; missing: boolean } {
  const [read, setRead] = useState<{ id: string; there: boolean } | null>(null)
  useEffect(() => {
    if (!id) return
    let one = ready.get(id), off = false
    const hold = () => { one = ready.get(id); if (one) one.users += 1 }
    if (one) hold()
    else void readyFor(id).then(there => {
      if (off) return
      hold()
      setRead({ id, there })
    })
    return () => {
      off = true
      if (!one) return
      one.users -= 1
      tidy(id)
    }
  }, [id])
  return { address: (id && ready.get(id)?.address) ?? null, missing: read !== null && read.id === id && !read.there }
}
