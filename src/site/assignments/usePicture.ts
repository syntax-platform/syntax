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

/** The picture of a question. `missing` once it is known not to be there. */
export function usePicture(id: string | null): { address: string | null; missing: boolean } {
  const [found, setFound] = useState<{ id: string; blob: Blob | null } | null>(null)
  useEffect(() => {
    if (!id) return
    let off = false
    readPicture(id).catch(() => null).then(blob => { if (!off) setFound({ id, blob }) })
    return () => { off = true }
  }, [id])
  const mine = found?.id === id ? found : null
  return { address: useBlobAddress(mine?.blob ?? null), missing: Boolean(id && mine && !mine.blob) }
}
