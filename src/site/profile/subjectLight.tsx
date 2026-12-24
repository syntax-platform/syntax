import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useEscape } from '../core/escape'
import type { LearningDonutData } from '../courses/stats'
import { normalizeCategoryKey } from '../ui/planet'
import type { StudiedCategoryPlanet } from './ProfileOrbit'

function useLight({ donut, categories, categoryOfCourse }: Omit<SubjectLightProps, 'children'>) {
  const [hovered, setHovered] = useState<string | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)
  const [slice, setSlice] = useState<string | null>(null)
  const planet = hovered ?? focused ?? pinned

  const fromRing = useMemo(() => {
    if (!slice) return null
    if (donut.mode !== 'subject') {
      const category = categoryOfCourse.get(slice)
      return category ? new Set([category]) : null
    }
    const key = normalizeCategoryKey(slice)
    if (key !== 'other') return new Set([key])
    const named = new Set(donut.slices.filter(other => other.id !== slice).map(other => normalizeCategoryKey(other.id)))
    return new Set(categories.map(category => category.categoryId).filter(id => !named.has(id)))
  }, [slice, donut, categories, categoryOfCourse])

  const toggle = useCallback((id: string) => setPinned(was => (was === id ? null : id)), [])
  // A planet stays lit until Escape, or a press anywhere that is not a planet.
  useEscape(Boolean(pinned), () => setPinned(null))
  useEffect(() => {
    if (!pinned) return
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Element && event.target.closest('.sx-orbit-planet-btn'))) setPinned(null)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [pinned])

  return useMemo(() => {
    const ofPlanet = (id: string) => (donut.mode === 'subject' ? normalizeCategoryKey(id) : categoryOfCourse.get(id)) === planet
    return {
      planet,
      pinned,
      /** The planets to light: the ring's own choice first. */
      lit: fromRing ?? (planet ? new Set([planet]) : null),
      /** The part of the ring to light. */
      sliceId: planet
        ? (donut.slices.find(({ id }) => ofPlanet(id)) ?? (donut.mode === 'subject' ? donut.slices.find(({ id }) => id === 'subject:other') : null))?.id ?? null
        : null,
      setHovered,
      setFocused,
      toggle,
      setSlice,
    }
  }, [planet, pinned, fromRing, donut, categoryOfCourse, toggle])
}

const nothing = () => {}
/** Someone else's profile has no planets, so there is nothing to light. */
const Light = createContext<ReturnType<typeof useLight>>({ planet: null, pinned: null, lit: null, sliceId: null, setHovered: nothing, setFocused: nothing, toggle: nothing, setSlice: nothing })
export const useSubjectLight = () => useContext(Light)

export interface SubjectLightProps {
  donut: LearningDonutData
  categories: readonly StudiedCategoryPlanet[]
  categoryOfCourse: ReadonlyMap<string, string>
  children: ReactNode
}

/** A subject pointed at among the planets lights its part of the ring, and the other way round. Only those two are drawn again. */
export function SubjectLight({ children, ...from }: SubjectLightProps) {
  return <Light value={useLight(from)}>{children}</Light>
}
