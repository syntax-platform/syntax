import { useEffect, useState } from 'react'

function watch(query: string, fallback: boolean): { matches: boolean; subscribe: (fn: () => void) => () => void } {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return { matches: fallback, subscribe: () => () => {} }
  }
  const media = window.matchMedia(query)
  return {
    matches: media.matches,
    subscribe: fn => {
      const onChange = () => fn()
      if (typeof media.addEventListener === 'function') {
        media.addEventListener('change', onChange)
        return () => media.removeEventListener('change', onChange)
      }
      media.addListener(onChange)
      return () => media.removeListener(onChange)
    },
  }
}

function useMedia(query: string, fallback: boolean): boolean {
  const [matches, setMatches] = useState(() => watch(query, fallback).matches)
  useEffect(() => {
    const media = watch(query, fallback)
    setMatches(media.matches)
    return media.subscribe(() => setMatches(watch(query, fallback).matches))
  }, [query, fallback])
  return matches
}

export function useReducedMotion(): boolean {
  return useMedia('(prefers-reduced-motion: reduce)', false)
}

export function useFinePointer(): boolean {
  return useMedia('(hover: hover) and (pointer: fine)', false)
}

const nodes = new Map<string, HTMLElement>()
const listeners = new Map<string, (on: boolean) => void>()
let centeredId: string | null = null
let listening = false

function recomputeCenter(): void {
  if (typeof window === 'undefined') return
  const mid = window.innerHeight / 2
  let best: string | null = null
  let bestDist = Number.POSITIVE_INFINITY
  for (const [id, el] of nodes) {
    const rect = el.getBoundingClientRect()
    if (rect.bottom <= 0 || rect.top >= window.innerHeight || rect.height < 8) continue
    const dist = Math.abs(rect.top + rect.height / 2 - mid)
    if (dist < bestDist) {
      bestDist = dist
      best = id
    }
  }
  if (best === centeredId) return
  const previous = centeredId
  centeredId = best
  if (previous) listeners.get(previous)?.(false)
  if (best) listeners.get(best)?.(true)
}

function ensureCenterListeners(): void {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('scroll', recomputeCenter, { passive: true, capture: true })
  window.addEventListener('resize', recomputeCenter)
}

/** The picture nearest the middle of a phone screen. One at a time. */
export function bindCentered(id: string, el: HTMLElement | null, onChange: (on: boolean) => void): () => void {
  if (!el) {
    nodes.delete(id)
    listeners.delete(id)
    if (centeredId === id) {
      centeredId = null
      onChange(false)
      recomputeCenter()
    }
    return () => {}
  }
  nodes.set(id, el)
  listeners.set(id, onChange)
  ensureCenterListeners()
  recomputeCenter()
  if (centeredId === id) onChange(true)
  return () => {
    nodes.delete(id)
    listeners.delete(id)
    if (centeredId === id) {
      centeredId = null
      onChange(false)
      recomputeCenter()
    }
  }
}
