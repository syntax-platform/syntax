import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Home as HomeIcon,
  LayoutGrid,
  Monitor,
  Moon,
  Plus,
  Search,
  SlidersHorizontal,
  Smartphone,
  Sun,
  User,
} from 'lucide-react'
import {
  buildDataset,
  getCourseState,
  HUE_HEX,
  SCHOOLS,
  USER_CLASSES,
  type ClassDef,
  type CourseItem,
  type SchoolDef,
} from './dataset'
import { GatherCard } from './GatherCard'
import { PixelSchoolMark } from './pixelMarks'
import { PocketFront } from './PocketFront'

type Face =
  | { kind: 'classes' }
  | { kind: 'library' }
  | { kind: 'school'; schoolId: string }
  | { kind: 'class'; classId: string }

type StripKey = 'all' | 'in-progress' | 'not-started' | 'finished'
type LibraryOrder = 'added' | 'active' | 'recent' | 'name'
type SchoolOrder = 'by-class' | 'newest' | 'name'

const THROWN = 'cubic-bezier(0.16, 1, 0.3, 1)'
const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
const PILE_ROTS = [-4, 3, -2, 5, -3]

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

interface CardPose {
  x: number
  y: number
  scale: number
  rot: number
  opacity: number
  zIndex: number
  visible: boolean
}

function readLivePose(el: HTMLElement, fallback: CardPose): CardPose {
  const cs = getComputedStyle(el)
  const op = Number.parseFloat(cs.opacity)
  const opacity = Number.isFinite(op) ? op : fallback.opacity
  const tf = cs.transform
  if (!tf || tf === 'none') {
    return { ...fallback, opacity }
  }
  try {
    const m = new DOMMatrixReadOnly(tf)
    const scale = Math.hypot(m.m11, m.m12) || 1
    const rot = (Math.atan2(m.m12, m.m11) * 180) / Math.PI
    return {
      x: m.m41,
      y: m.m42,
      scale,
      rot,
      opacity,
      zIndex: fallback.zIndex,
      visible: opacity > 0.02,
    }
  } catch {
    return { ...fallback, opacity }
  }
}

function poseToTransform(p: CardPose): string {
  return `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) rotate(${p.rot.toFixed(2)}deg) scale(${p.scale.toFixed(4)})`
}

declare global {
  interface Window {
    __go?: (target: string) => void
    __hide?: (hidden: boolean) => void
    __stress?: (sixty: boolean) => void
  }
}

export function App() {
  const dataset = useMemo(() => buildDataset(), [])

  const [dark, setDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false
    return document.documentElement.dataset.theme === 'dark'
  })
  const [phonePreview, setPhonePreview] = useState<boolean>(false)
  const [slow5x, setSlow5x] = useState<boolean>(false)
  const [stress60, setStress60] = useState<boolean>(false)

  // Title Row is the switch (look-1.md 2.1)
  const [face, setFace] = useState<Face>({ kind: 'classes' })
  const [strip, setStrip] = useState<StripKey>('all')
  const [schoolGrade, setSchoolGrade] = useState<string>('all')
  const [libOrder, setLibOrder] = useState<LibraryOrder>('added')
  const [schoolOrder, setSchoolOrder] = useState<SchoolOrder>('by-class')
  const [subjectFilter, setSubjectFilter] = useState<string | null>(null)
  const [hideFinished, setHideFinished] = useState<boolean>(false)
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [menuOpen, setMenuOpen] = useState<boolean>(false)
  const [scrolled, setScrolled] = useState<boolean>(false)
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({})
  const [toast, setToast] = useState<string | null>(null)

  const [hoveredPocket, setHoveredPocket] = useState<string | null>(null)
  const [realIsPhone, setRealIsPhone] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  )

  const stageRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const cardElMap = useRef<Map<string, HTMLDivElement>>(new Map())
  const cardAnimMap = useRef<Map<string, Animation>>(new Map())
  const cardPoseMap = useRef<Map<string, CardPose>>(new Map())
  const pocketBackRefMap = useRef<Map<string, HTMLDivElement>>(new Map())
  const pocketFrontRefMap = useRef<Map<string, HTMLDivElement>>(new Map())
  const pocketAnimMap = useRef<Map<string, Animation>>(new Map())
  const pilePillRef = useRef<HTMLButtonElement>(null)

  const cardRefCallbacks = useRef<Map<string, (el: HTMLDivElement | null) => void>>(new Map())
  const pocketBackRefCallbacks = useRef<Map<string, (el: HTMLDivElement | null) => void>>(new Map())
  const pocketFrontRefCallbacks = useRef<Map<string, (el: HTMLDivElement | null) => void>>(new Map())

  const prevFaceKindRef = useRef<string>('classes')
  const prevHideRef = useRef<boolean>(false)
  const toastTimerRef = useRef<number | null>(null)
  const layoutTickRef = useRef<number>(0)
  const [resizeTick, setResizeTick] = useState(0)

  const isPhone = phonePreview || realIsPhone
  const timeMult = slow5x ? 5 : 1

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    setToast(msg)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3000)
  }, [])

  // Expose benchmark hooks for Builder L & Planner B
  useEffect(() => {
    window.__go = (target: string) => {
      if (target === 'classes') setFace({ kind: 'classes' })
      else if (target === 'library') setFace({ kind: 'library' })
      else if (target === 'ea') setFace({ kind: 'school', schoolId: 'example-academy' })
      else if (target === 'et') setFace({ kind: 'school', schoolId: 'example-tutoring' })
      else if (target.startsWith('class:')) setFace({ kind: 'class', classId: target.slice(6) })
    }
    window.__hide = (h: boolean) => setHideFinished(Boolean(h))
    window.__stress = (sixty: boolean) => setStress60(Boolean(sixty))
    return () => {
      delete window.__go
      delete window.__hide
      delete window.__stress
    }
  }, [])

  useEffect(() => {
    const theme = dark ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try {
      localStorage.setItem('syntax.libv2.p1gather.theme', theme)
    } catch {
      // ignore
    }
  }, [dark])

  useEffect(() => {
    const onResize = () => {
      setRealIsPhone(window.innerWidth < 640)
      setResizeTick(t => t + 1)
    }
    const onScroll = () => setScrolled(window.scrollY > 4)
    window.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const userCourses = stress60 ? dataset.userCourses60 : dataset.userCourses24

  const stageCourses = useMemo(() => {
    if (face.kind === 'school') {
      const schoolList = dataset.schoolLibraries[face.schoolId] ?? []
      const map = new Map<string, CourseItem>()
      for (const c of userCourses) map.set(c.id, c)
      for (const c of schoolList) {
        if (!map.has(c.id)) map.set(c.id, c)
        else {
          const existing = map.get(c.id)!
          map.set(c.id, {
            ...existing,
            schoolClassLabel: c.schoolClassLabel,
            schoolGrade: c.schoolGrade,
          })
        }
      }
      return [...map.values()]
    }
    return userCourses
  }, [face, userCourses, dataset.schoolLibraries])

  // Pocket index for class-by-class wave flight (look-1.md 6.1)
  const pocketOrderList = useMemo(() => [...USER_CLASSES.map(c => c.id), 'other'], [])
  const pocketIndexMap = useMemo(() => {
    const m = new Map<string, number>()
    pocketOrderList.forEach((id, i) => m.set(id, i))
    return m
  }, [pocketOrderList])

  const pocketCoursesMap = useMemo(() => {
    const map = new Map<string, CourseItem[]>()
    for (const id of pocketOrderList) map.set(id, [])

    for (const c of userCourses) {
      const key = c.pocketId ?? 'other'
      const arr = map.get(key)
      if (arr) arr.push(c)
    }

    const rankOf = (c: CourseItem) => {
      if (c.dueLabel) return 0
      const st = getCourseState(c)
      if (st === 'in-progress') return 1
      if (st === 'not-started') return 2
      return 3
    }

    for (const [k, arr] of map) {
      arr.sort((a, b) => rankOf(a) - rankOf(b) || a.name.localeCompare(b.name))
      map.set(k, arr)
    }
    return map
  }, [userCourses, pocketOrderList])

  const libraryQueryFilter = useCallback(
    (c: CourseItem) => {
      const q = searchQuery.trim().toLowerCase()
      if (!q) return true
      return (
        c.name.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.schoolClassLabel.toLowerCase().includes(q)
      )
    },
    [searchQuery],
  )

  const yourLibraryAllMatching = useMemo(() => {
    return userCourses.filter(c => {
      if (!libraryQueryFilter(c)) return false
      if (subjectFilter && c.subject !== subjectFilter) return false
      return true
    })
  }, [userCourses, libraryQueryFilter, subjectFilter])

  const yourFinishedMatching = useMemo(
    () => yourLibraryAllMatching.filter(c => getCourseState(c) === 'finished'),
    [yourLibraryAllMatching],
  )

  const showFinishedPile =
    face.kind === 'library' && hideFinished && strip === 'all' && yourFinishedMatching.length > 0

  const yourLibraryGridCourses = useMemo(() => {
    const filtered = yourLibraryAllMatching.filter(c => {
      const st = getCourseState(c)
      if (showFinishedPile && st === 'finished') return false
      if (strip !== 'all' && st !== strip) return false
      return true
    })
    const stateRank = { 'in-progress': 0, 'not-started': 1, finished: 2 } as const
    if (libOrder === 'added') return filtered
    return [...filtered].sort((a, b) => {
      if (libOrder === 'name') return a.name.localeCompare(b.name)
      if (libOrder === 'recent') {
        const ao = a.openedOrder ?? 9999
        const bo = b.openedOrder ?? 9999
        if (ao !== bo) return ao - bo
        return a.name.localeCompare(b.name)
      }
      const sa = stateRank[getCourseState(a)]
      const sb = stateRank[getCourseState(b)]
      if (sa !== sb) return sa - sb
      return a.name.localeCompare(b.name)
    })
  }, [yourLibraryAllMatching, showFinishedPile, strip, libOrder])

  const activeSchool: SchoolDef | null =
    face.kind === 'school' ? SCHOOLS.find(s => s.id === face.schoolId) ?? null : null

  const schoolLibraryBase = useMemo(() => {
    if (!activeSchool) return []
    const list = dataset.schoolLibraries[activeSchool.id] ?? []
    return list.filter(c => {
      if (!libraryQueryFilter(c)) return false
      if (schoolGrade !== 'all' && c.schoolGrade !== schoolGrade) return false
      if (subjectFilter && c.subject !== subjectFilter) return false
      if (hideFinished && getCourseState(c) === 'finished') return false
      return true
    })
  }, [activeSchool, dataset.schoolLibraries, libraryQueryFilter, schoolGrade, subjectFilter, hideFinished])

  const schoolLibraryOrdered = useMemo(() => {
    const list = [...schoolLibraryBase]
    if (schoolOrder === 'name') return list.sort((a, b) => a.name.localeCompare(b.name))
    if (schoolOrder === 'newest') return list.reverse()
    return list.sort((a, b) => {
      const ga = Number(a.schoolGrade) || 99
      const gb = Number(b.schoolGrade) || 99
      if (ga !== gb) return ga - gb
      const cc = a.schoolClassLabel.localeCompare(b.schoolClassLabel)
      if (cc !== 0) return cc
      return a.name.localeCompare(b.name)
    })
  }, [schoolLibraryBase, schoolOrder])

  const schoolClassGroups = useMemo(() => {
    if (schoolOrder !== 'by-class') return null
    const groups: { label: string; items: CourseItem[] }[] = []
    for (const c of schoolLibraryOrdered) {
      const last = groups[groups.length - 1]
      if (last && last.label === c.schoolClassLabel) last.items.push(c)
      else groups.push({ label: c.schoolClassLabel, items: [c] })
    }
    return groups
  }, [schoolLibraryOrdered, schoolOrder])

  const subjectCounts = useMemo(() => {
    const base = face.kind === 'school' ? (dataset.schoolLibraries[face.schoolId] ?? []) : userCourses
    const counts = new Map<string, number>()
    for (const c of base) counts.set(c.subject, (counts.get(c.subject) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [face, dataset.schoolLibraries, userCourses])

  const visibleStripTabs = useMemo(() => {
    const counts = {
      all: yourLibraryAllMatching.length,
      'in-progress': yourLibraryAllMatching.filter(c => getCourseState(c) === 'in-progress').length,
      'not-started': yourLibraryAllMatching.filter(c => getCourseState(c) === 'not-started').length,
      finished: yourFinishedMatching.length,
    }
    const allTabs: { id: StripKey; label: string }[] = [
      { id: 'all', label: 'All' },
      { id: 'in-progress', label: 'In Progress' },
      { id: 'not-started', label: 'Not Started' },
      { id: 'finished', label: 'Finished' },
    ]
    return allTabs.filter(t => t.id === 'all' || (counts[t.id] > 0 && counts[t.id] < counts.all))
  }, [yourLibraryAllMatching, yourFinishedMatching.length])

  // ==========================================================================
  // CORE CLASS-BY-CLASS MID-FLIGHT REVERSIBLE COMPOSITOR ENGINE (look-1.md 6)
  // ==========================================================================
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage || face.kind === 'class') return

    const reduced = prefersReducedMotion()
    const stageRect = stage.getBoundingClientRect()
    const cardW = isPhone ? 173 : 204
    const cardH = isPhone ? 196 : 228
    const isInitialMount = layoutTickRef.current === 0
    layoutTickRef.current += 1

    const prevKind = prevFaceKindRef.current
    prevFaceKindRef.current = face.kind
    const hideChanged = prevHideRef.current !== showFinishedPile
    prevHideRef.current = showFinishedPile

    let anyRunning = false
    for (const anim of cardAnimMap.current.values()) {
      if (anim.playState === 'running') {
        anyRunning = true
        break
      }
    }

    // 1. READ PHASE (all DOM reads upfront, zero interleaved read/write!)
    const pocketRects = new Map<string, DOMRect>()
    stage.querySelectorAll<HTMLElement>('[data-pocket-slot]').forEach(el => {
      const id = el.dataset.pocketSlot
      if (id) pocketRects.set(id, el.getBoundingClientRect())
    })

    const anchorRects = new Map<string, DOMRect>()
    stage.querySelectorAll<HTMLElement>('[data-card-anchor]').forEach(el => {
      const id = el.dataset.cardAnchor
      if (id) anchorRects.set(id, el.getBoundingClientRect())
    })

    const pileEl = stage.querySelector<HTMLElement>('[data-pile-anchor="finished"]')
    const pileRect = pileEl ? pileEl.getBoundingClientRect() : null

    const livePoses = new Map<string, CardPose>()
    for (const c of stageCourses) {
      const el = cardElMap.current.get(c.id)
      if (!el) continue
      const prevPose = cardPoseMap.current.get(c.id)
      if (prevPose) livePoses.set(c.id, readLivePose(el, prevPose))
    }

    // 2. COMPUTE TARGET POSES (look-1.md sections 4 & 6.5)
    const targets = new Map<string, CardPose>()
    const finishedIndexMap = new Map<string, number>()
    yourFinishedMatching.forEach((c, idx) => finishedIndexMap.set(c.id, idx))

    for (const c of stageCourses) {
      if (face.kind === 'classes') {
        const pId = c.pocketId ?? 'other'
        const pRect = pocketRects.get(pId)
        const pList = pocketCoursesMap.get(pId) ?? []
        const rank = pList.findIndex(item => item.id === c.id)

        if (pRect && rank >= 0) {
          const px = pRect.left - stageRect.left
          const py = pRect.top - stageRect.top
          const pw = pRect.width
          const ph = pRect.height

          // look-1.md 4: scaled to 44% of pocket width (114px at 260)
          const targetW = pw * 0.44
          const scale = targetW / cardW
          const scaledW = cardW * scale

          if (rank < 3) {
            const visCount = Math.min(3, pList.length)
            // Centered fan for 1 or 2 cards (Planner A note #1); -24%, 0, +24% and -7, 0, +7 deg for 3 cards (look-1.md 4)
            const xFracs =
              visCount === 1
                ? [0.5]
                : visCount === 2
                  ? [0.36, 0.64]
                  : [0.26, 0.5, 0.74]
            const rots =
              visCount === 1
                ? [0]
                : visCount === 2
                  ? [-4, 4]
                  : [-7, 0, 7]
            const yOffs =
              visCount === 1
                ? [4]
                : visCount === 2
                  ? [8, 8]
                  : [12, 4, 12]

            const x = px + pw * xFracs[rank]! - scaledW / 2
            const y = py + yOffs[rank]!
            targets.set(c.id, {
              x,
              y,
              scale,
              rot: rots[rank]!,
              opacity: 1,
              zIndex: visCount === 3 ? (rank === 1 ? 14 : rank === 0 ? 12 : 13) : 12 + rank,
              visible: true,
            })
          } else {
            // Cards past the third slide inside behind the pocket front and fade out as they land
            const x = px + (pw - scaledW) / 2
            const y = py + ph * 0.46
            targets.set(c.id, {
              x,
              y,
              scale: scale * 0.9,
              rot: 0,
              opacity: 0,
              zIndex: 10,
              visible: false,
            })
          }
        } else {
          targets.set(c.id, { x: 0, y: 0, scale: 0.7, rot: 0, opacity: 0, zIndex: 5, visible: false })
        }
      } else {
        // Library or School Library
        const aRect = anchorRects.get(c.id)
        if (aRect) {
          targets.set(c.id, {
            x: aRect.left - stageRect.left,
            y: aRect.top - stageRect.top,
            scale: 1,
            rot: 0,
            opacity: 1,
            zIndex: 15,
            visible: true,
          })
        } else if (showFinishedPile && pileRect && finishedIndexMap.has(c.id)) {
          // look-1.md 6.5: 94% scale, +3px right & -5px up each, turned -4, 3, -2, 5, -3 deg, up to 5 showing
          const fRank = finishedIndexMap.get(c.id)!
          const px = pileRect.left - stageRect.left
          const py = pileRect.top - stageRect.top
          if (fRank < 5) {
            const scale = 0.94
            const x = px + (pileRect.width - cardW * scale) / 2 + (fRank - 2) * 3
            const y = py + 12 - fRank * 4
            targets.set(c.id, {
              x,
              y,
              scale,
              rot: PILE_ROTS[fRank] ?? 0,
              opacity: 1,
              zIndex: 11 + fRank,
              visible: true,
            })
          } else {
            targets.set(c.id, {
              x: px + (pileRect.width - cardW * 0.88) / 2,
              y: py + 14,
              scale: 0.88,
              rot: 0,
              opacity: 0,
              zIndex: 10,
              visible: false,
            })
          }
        } else {
          const prev = livePoses.get(c.id)
          targets.set(c.id, {
            x: prev?.x ?? 0,
            y: prev?.y ?? 0,
            scale: 0.92,
            rot: 0,
            opacity: 0,
            zIndex: 4,
            visible: false,
          })
        }
      }
    }

    // Pause foil drift while cards are flying so 6x-throttled CPUs keep 60fps (Builder L finding #3)
    stage.dataset.flying = 'true'
    const clearFlyingTimer = window.setTimeout(() => {
      if (stageRef.current) delete stageRef.current.dataset.flying
    }, 820 * timeMult)

    // 3. WRITE / ANIMATE PHASE (class-by-class Thrown flight, 100% compositor!)
    const viewTop = -stageRect.top - 260
    const viewBottom = window.innerHeight - stageRect.top + 260

    for (const c of stageCourses) {
      const el = cardElMap.current.get(c.id)
      const target = targets.get(c.id)
      if (!el || !target) continue

      const prevAnim = cardAnimMap.current.get(c.id)
      if (prevAnim) {
        prevAnim.cancel()
        cardAnimMap.current.delete(c.id)
      }

      const from = livePoses.get(c.id)
      el.style.zIndex = String(target.zIndex)
      el.style.pointerEvents =
        face.kind !== 'classes' && target.visible && !(showFinishedPile && finishedIndexMap.has(c.id))
          ? 'auto'
          : 'none'

      const onScreen =
        (target.y + cardH >= viewTop && target.y <= viewBottom) ||
        (from !== undefined && from.y + cardH >= viewTop && from.y <= viewBottom)

      if (isInitialMount || !from || !onScreen) {
        el.style.transform = poseToTransform(target)
        el.style.opacity = String(target.opacity)
        cardPoseMap.current.set(c.id, target)
        continue
      }

      if (reduced) {
        // look-1.md 6.7: 160ms cross fade, nothing flies
        el.style.transform = poseToTransform(target)
        const fade = el.animate([{ opacity: from.opacity }, { opacity: target.opacity }], {
          duration: 160,
          easing: 'ease-out',
          fill: 'both',
        })
        cardAnimMap.current.set(c.id, fade)
        cardPoseMap.current.set(c.id, target)
        fade.onfinish = () => {
          if (cardAnimMap.current.get(c.id) === fade) {
            el.style.opacity = String(target.opacity)
            fade.cancel()
            cardAnimMap.current.delete(c.id)
          }
        }
        continue
      }

      const unchanged =
        Math.abs(from.x - target.x) < 0.5 &&
        Math.abs(from.y - target.y) < 0.5 &&
        Math.abs(from.scale - target.scale) < 0.002 &&
        Math.abs(from.rot - target.rot) < 0.1 &&
        Math.abs(from.opacity - target.opacity) < 0.01

      if (unchanged) {
        el.style.transform = poseToTransform(target)
        el.style.opacity = String(target.opacity)
        cardPoseMap.current.set(c.id, target)
        continue
      }

      // Class-by-class stagger (look-1.md 6.1 & 6.2)
      const pId = c.pocketId ?? 'other'
      const classIdx = pocketIndexMap.get(pId) ?? 0
      const pList = pocketCoursesMap.get(pId) ?? []
      const rankInClass = Math.max(0, pList.findIndex(item => item.id === c.id))

      const isGathering = face.kind === 'classes' && prevKind !== 'classes'
      const isSpreading = face.kind === 'library' && prevKind === 'classes'

      let delay = 0
      if (!anyRunning) {
        if (isGathering) {
          delay = Math.min(300, classIdx * 35 + Math.min(rankInClass, 6) * 12)
        } else if (isSpreading) {
          delay = Math.min(340, 90 + classIdx * 35 + Math.min(rankInClass, 6) * 12)
        } else {
          delay = Math.min(180, rankInClass * 14)
        }
      }

      const duration = (anyRunning ? 380 : 480) * timeMult
      const anim = el.animate(
        [
          { transform: poseToTransform(from), opacity: from.opacity },
          { transform: poseToTransform(target), opacity: target.opacity },
        ],
        {
          duration,
          delay: delay * timeMult,
          easing: THROWN,
          fill: 'both',
        },
      )

      cardAnimMap.current.set(c.id, anim)
      cardPoseMap.current.set(c.id, target)

      anim.onfinish = () => {
        if (cardAnimMap.current.get(c.id) === anim) {
          el.style.transform = poseToTransform(target)
          el.style.opacity = String(target.opacity)
          anim.cancel()
          cardAnimMap.current.delete(c.id)
        }
      }
    }

    // Animate Pocket Backs & Fronts arriving class by class (look-1.md 6.1)
    if (face.kind === 'classes' && !isInitialMount && !reduced && prevKind !== 'classes') {
      for (const pId of pocketOrderList) {
        const cIdx = pocketIndexMap.get(pId) ?? 0
        const backEl = pocketBackRefMap.current.get(pId)
        const frontEl = pocketFrontRefMap.current.get(pId)

        if (backEl) {
          const prevB = pocketAnimMap.current.get(`back:${pId}`)
          if (prevB) prevB.cancel()
          const bAnim = backEl.animate(
            [
              { opacity: 0, transform: 'translate3d(0, 18px, 0)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            ],
            {
              duration: 240 * timeMult,
              delay: (anyRunning ? 0 : 200 + cIdx * 35) * timeMult,
              easing: THROWN,
              fill: 'both',
            },
          )
          pocketAnimMap.current.set(`back:${pId}`, bAnim)
          bAnim.onfinish = () => {
            backEl.style.opacity = '1'
            backEl.style.transform = 'none'
            bAnim.cancel()
            pocketAnimMap.current.delete(`back:${pId}`)
          }
        }

        if (frontEl) {
          const prevF = pocketAnimMap.current.get(`front:${pId}`)
          if (prevF) prevF.cancel()
          const fAnim = frontEl.animate(
            [
              { opacity: 0, transform: 'translate3d(0, 28px, 0)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            ],
            {
              duration: 300 * timeMult,
              delay: (anyRunning ? 0 : 250 + cIdx * 35) * timeMult,
              easing: THROWN,
              fill: 'both',
            },
          )
          pocketAnimMap.current.set(`front:${pId}`, fAnim)
          fAnim.onfinish = () => {
            frontEl.style.opacity = '1'
            frontEl.style.transform = 'none'
            fAnim.cancel()
            pocketAnimMap.current.delete(`front:${pId}`)
          }
        }
      }
    }

    // Finished Pile Pill fades in at 380ms over 260ms (look-1.md 6.5)
    if (showFinishedPile && hideChanged && pilePillRef.current && !reduced) {
      pilePillRef.current.animate(
        [
          { opacity: 0, transform: 'translate3d(-50%, 8px, 0)' },
          { opacity: 1, transform: 'translate3d(-50%, 0, 0)' },
        ],
        {
          duration: 260 * timeMult,
          delay: 380 * timeMult,
          easing: EASE_OUT,
          fill: 'both',
        },
      )
    }

    return () => window.clearTimeout(clearFlyingTimer)
  }, [
    face,
    stageCourses,
    pocketCoursesMap,
    pocketOrderList,
    pocketIndexMap,
    yourLibraryGridCourses,
    yourFinishedMatching,
    schoolLibraryOrdered,
    showFinishedPile,
    isPhone,
    resizeTick,
    timeMult,
  ])

  // ==========================================================================
  // POCKET HOVER: Three cards lift 10px sequentially, 30ms apart, 260ms (look-1.md 4)
  // ==========================================================================
  useEffect(() => {
    if (face.kind !== 'classes' || prefersReducedMotion()) return

    for (const pId of pocketOrderList) {
      const list = pocketCoursesMap.get(pId) ?? []
      const count = Math.min(3, list.length)
      const isHovered = hoveredPocket === pId

      for (let rank = 0; rank < count; rank++) {
        const course = list[rank]
        if (!course) continue
        const el = cardElMap.current.get(course.id)
        const base = cardPoseMap.current.get(course.id)
        if (!el || !base || cardAnimMap.current.has(course.id)) continue

        const lifted: CardPose = isHovered ? { ...base, y: base.y - 10 } : base
        el.animate(
          [{ transform: getComputedStyle(el).transform }, { transform: poseToTransform(lifted) }],
          {
            duration: 260 * timeMult,
            delay: (isHovered ? rank * 30 : 0) * timeMult,
            easing: EASE_OUT,
            fill: 'forwards',
          },
        )
      }
    }
  }, [hoveredPocket, face.kind, pocketCoursesMap, pocketOrderList, timeMult])

  // Stable ref callback helpers
  const setCardRef = useCallback((id: string) => {
    let fn = cardRefCallbacks.current.get(id)
    if (!fn) {
      fn = (el: HTMLDivElement | null) => {
        if (el) cardElMap.current.set(id, el)
        else cardElMap.current.delete(id)
      }
      cardRefCallbacks.current.set(id, fn)
    }
    return fn
  }, [])

  const setPocketBackRef = useCallback((id: string) => {
    let fn = pocketBackRefCallbacks.current.get(id)
    if (!fn) {
      fn = (el: HTMLDivElement | null) => {
        if (el) pocketBackRefMap.current.set(id, el)
        else pocketBackRefMap.current.delete(id)
      }
      pocketBackRefCallbacks.current.set(id, fn)
    }
    return fn
  }, [])

  const setPocketFrontRef = useCallback((id: string) => {
    let fn = pocketFrontRefCallbacks.current.get(id)
    if (!fn) {
      fn = (el: HTMLDivElement | null) => {
        if (el) pocketFrontRefMap.current.set(id, el)
        else pocketFrontRefMap.current.delete(id)
      }
      pocketFrontRefCallbacks.current.set(id, fn)
    }
    return fn
  }, [])

  // Inside-a-class view data (look-1.md 5)
  const openClassDef: ClassDef | null =
    face.kind === 'class' ? USER_CLASSES.find(c => c.id === face.classId) ?? null : null
  const openClassSchool: SchoolDef | null = openClassDef
    ? SCHOOLS.find(s => s.id === openClassDef.schoolId) ?? null
    : null
  const openClassCourses = useMemo(() => {
    if (face.kind !== 'class') return []
    return pocketCoursesMap.get(face.classId) ?? []
  }, [face, pocketCoursesMap])

  const openClassTopics = useMemo(() => {
    if (face.kind !== 'class') return []
    if (face.classId === 'other') {
      return [
        {
          id: 'other',
          name: 'Other Courses',
          active: openClassCourses.filter(c => getCourseState(c) !== 'finished'),
          finished: openClassCourses.filter(c => getCourseState(c) === 'finished'),
        },
      ]
    }
    const cls = USER_CLASSES.find(c => c.id === face.classId)
    if (!cls) return []
    const groups = cls.topics
      .map(t => {
        const items = openClassCourses.filter(c => c.topicId === t.id)
        return {
          id: t.id,
          name: t.name,
          active: items.filter(c => getCourseState(c) !== 'finished'),
          finished: items.filter(c => getCourseState(c) === 'finished'),
        }
      })
      .filter(g => g.active.length > 0 || g.finished.length > 0)

    const firstCourse = openClassCourses[0]
    if (firstCourse) {
      groups.sort((a, b) => (a.id === firstCourse.topicId ? -1 : b.id === firstCourse.topicId ? 1 : 0))
    }
    return groups
  }, [face, openClassCourses])

  const finishedIdSet = useMemo(
    () => new Set(yourFinishedMatching.map(c => c.id)),
    [yourFinishedMatching],
  )

  const renderShell = (framedPhone: boolean) => (
    <div className={`pg-shell${framedPhone ? ' is-phone-frame' : ''}`}>
      {/* ================= DESKTOP TOP BAR (64px) ================= */}
      <header className="pg-desk-bar">
        <div className="pg-desk-bar-inner">
          <div className="pg-desk-left">
            <span className="pg-wordmark">Syntax</span>
            <nav className="sx-capsule" aria-label="Main">
              <div className="sx-capsule-track">
                <button type="button" className="sx-capsule-item" onClick={() => showToast('Home')}>
                  <span className="sx-capsule-label">Home</span>
                </button>
                <button
                  type="button"
                  className="sx-capsule-item"
                  aria-current="page"
                  onClick={() => {
                    if (face.kind !== 'classes') setFace({ kind: 'classes' })
                    else window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                >
                  <span className="sx-capsule-pill" data-place="inside" />
                  <span className="sx-capsule-label">Classes</span>
                </button>
              </div>
            </nav>
          </div>

          <div className="pg-desk-right">
            {face.kind !== 'classes' && face.kind !== 'class' && (
              <label className="pg-search">
                <Search size={15} strokeWidth={2} className="pg-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={
                    activeSchool ? `Search ${activeSchool.name}` : 'Search Your Library'
                  }
                  aria-label="Search courses"
                />
              </label>
            )}

            <button
              type="button"
              className="pg-icon-btn sx-pressable"
              aria-label={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              onClick={() => setDark(d => !d)}
            >
              {dark ? <Sun size={16} strokeWidth={2} /> : <Moon size={16} strokeWidth={2} />}
            </button>
          </div>
        </div>
      </header>

      {/* ================= PHONE TOP BAR (56px) ================= */}
      <header className="pg-phone-bar">
        <span className="pg-wordmark is-compact">Syntax</span>
        <button
          type="button"
          className="pg-icon-btn is-small sx-pressable"
          aria-label={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          onClick={() => setDark(d => !d)}
        >
          {dark ? <Sun size={15} strokeWidth={2} /> : <Moon size={15} strokeWidth={2} />}
        </button>
      </header>

      {/* ================= STICKY TITLE ROW: THE SWITCH (look-1.md 2.1) ================= */}
      <div className={`pg-title-bar${scrolled ? ' is-scrolled' : ''}`}>
        <div className="pg-title-bar-inner">
          <div className="pg-title-scroll-wrap">
            {face.kind === 'class' ? (
              <div className="pg-title-switch" role="tablist" aria-label="Your Classes">
                <button
                  type="button"
                  className="pg-title-back-btn sx-pressable"
                  onClick={() => setFace({ kind: 'classes' })}
                  aria-label="Back to Classes"
                >
                  <ArrowLeft size={18} strokeWidth={2.1} />
                </button>
                {USER_CLASSES.map(cls => {
                  const active = face.classId === cls.id
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`pg-title-word${active ? ' is-active' : ''}`}
                      onClick={() => setFace({ kind: 'class', classId: cls.id })}
                    >
                      <span>{cls.name}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="pg-title-switch" role="tablist" aria-label="Library and Classes">
                <button
                  type="button"
                  role="tab"
                  aria-selected={face.kind === 'classes'}
                  className={`pg-title-word${face.kind === 'classes' ? ' is-active' : ''}`}
                  data-testid="switch-classes"
                  onClick={() => setFace({ kind: 'classes' })}
                >
                  <span>Classes</span>
                  {face.kind === 'classes' && (
                    <span className="pg-title-count">{USER_CLASSES.length}</span>
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={face.kind === 'library'}
                  className={`pg-title-word${face.kind === 'library' ? ' is-active' : ''}`}
                  data-testid="switch-library"
                  onClick={() => setFace({ kind: 'library' })}
                >
                  <span>Library</span>
                  {face.kind === 'library' && (
                    <span className="pg-title-count">{yourLibraryAllMatching.length}</span>
                  )}
                </button>

                <span className="pg-title-divider" aria-hidden="true" />

                {SCHOOLS.map(school => {
                  const active = face.kind === 'school' && face.schoolId === school.id
                  return (
                    <button
                      key={school.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`pg-title-word is-school${active ? ' is-active' : ''}`}
                      onClick={() => {
                        setFace({ kind: 'school', schoolId: school.id })
                        setSubjectFilter(null)
                        setSchoolGrade('all')
                      }}
                    >
                      <PixelSchoolMark kind={school.mark} size={22} dark={dark} />
                      <span>{school.name}</span>
                      {active && (
                        <span className="pg-title-count">{schoolLibraryOrdered.length}</span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Fixed at right end outside anything that slides */}
          <button
            type="button"
            className="pg-add-class-btn sx-pressable"
            onClick={() => showToast('Add a Class (Piece 2)')}
            aria-label="Add a Class"
          >
            <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
            <span className="pg-add-class-label">Add a Class</span>
          </button>
        </div>
      </div>

      {/* ================= MAIN CONTENT (1100px wide, 24px side gutter) ================= */}
      <main className="pg-main">
        {/* Control Row: Library & School Library ONLY (count removed, stands once in title row!) */}
        {(face.kind === 'library' || face.kind === 'school') && (
          <div className="pg-controls-row">
            <div className="pg-controls-left">
              {face.kind === 'library' ? (
                <div className="sx-capsule pg-strip" role="tablist" aria-label="Show">
                  <div className="sx-capsule-track">
                    {visibleStripTabs.map(tab => {
                      const active = strip === tab.id
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          className={`sx-capsule-item${active ? ' is-active' : ''}`}
                          onClick={() => setStrip(tab.id)}
                        >
                          {active && <span className="sx-capsule-pill" data-place="inside" />}
                          <span className="sx-capsule-label">{tab.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : (
                activeSchool && (
                  <div className="sx-capsule pg-strip" role="tablist" aria-label="Grade">
                    <div className="sx-capsule-track">
                      {['all', ...activeSchool.grades].map(g => {
                        const active = schoolGrade === g
                        return (
                          <button
                            key={g}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            className={`sx-capsule-item${active ? ' is-active' : ''}`}
                            onClick={() => setSchoolGrade(g)}
                          >
                            {active && <span className="sx-capsule-pill" data-place="inside" />}
                            <span className="sx-capsule-label">
                              {g === 'all' ? 'All Grades' : `Grade ${g}`}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              )}
            </div>

            <div className="pg-controls-right">
              <div className="pg-menu-wrap" ref={menuRef}>
                <button
                  type="button"
                  className={`pg-menu-btn sx-pressable${hideFinished || subjectFilter ? ' has-active' : ''}`}
                  aria-expanded={menuOpen}
                  data-testid="view-menu-btn"
                  onClick={() => setMenuOpen(o => !o)}
                >
                  <SlidersHorizontal size={15} strokeWidth={2} aria-hidden="true" />
                  <span>
                    {face.kind === 'library'
                      ? libOrder === 'added'
                        ? 'Recently Added'
                        : libOrder === 'active'
                          ? 'In Progress First'
                          : libOrder === 'recent'
                            ? 'Recently Opened'
                            : 'Name'
                      : schoolOrder === 'by-class'
                        ? 'By Class'
                        : schoolOrder === 'newest'
                          ? 'Newest'
                          : 'Name'}
                  </span>
                  <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />
                </button>

                {menuOpen && (
                  <div className="pg-menu-panel" role="menu">
                    <div className="pg-menu-section-label">Order</div>
                    {face.kind === 'library'
                      ? (
                          [
                            ['added', 'Recently Added'],
                            ['active', 'In Progress First'],
                            ['recent', 'Recently Opened'],
                            ['name', 'Name'],
                          ] as const
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            className={`pg-menu-item${libOrder === id ? ' is-selected' : ''}`}
                            onClick={() => {
                              setLibOrder(id)
                              setMenuOpen(false)
                            }}
                          >
                            <span>{label}</span>
                            {libOrder === id && <Check size={14} strokeWidth={2.4} />}
                          </button>
                        ))
                      : (
                          [
                            ['by-class', 'By Class'],
                            ['newest', 'Newest'],
                            ['name', 'Name'],
                          ] as const
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            className={`pg-menu-item${schoolOrder === id ? ' is-selected' : ''}`}
                            onClick={() => {
                              setSchoolOrder(id)
                              setMenuOpen(false)
                            }}
                          >
                            <span>{label}</span>
                            {schoolOrder === id && <Check size={14} strokeWidth={2.4} />}
                          </button>
                        ))}

                    {subjectCounts.length >= 2 && (
                      <>
                        <div className="pg-menu-divider" />
                        <div className="pg-menu-section-label">Subject</div>
                        <div className="pg-menu-subjects">
                          <button
                            type="button"
                            className={`pg-subj-chip${subjectFilter === null ? ' is-selected' : ''}`}
                            onClick={() => setSubjectFilter(null)}
                          >
                            All
                          </button>
                          {subjectCounts.map(([subj, count]) => (
                            <button
                              key={subj}
                              type="button"
                              className={`pg-subj-chip${subjectFilter === subj ? ' is-selected' : ''}`}
                              onClick={() => setSubjectFilter(cur => (cur === subj ? null : subj))}
                            >
                              <span>{subj}</span>
                              <span className="pg-subj-count">{count}</span>
                            </button>
                          ))}
                        </div>
                      </>
                    )}

                    <div className="pg-menu-divider" />
                    <button
                      type="button"
                      role="switch"
                      aria-checked={hideFinished}
                      className="pg-menu-switch-row"
                      data-testid="hide-finished-switch"
                      onClick={() => {
                        setHideFinished(h => !h)
                        if (!hideFinished && strip === 'finished') setStrip('all')
                      }}
                    >
                      <span>Hide Finished</span>
                      <span className={`pg-switch-pill${hideFinished ? ' is-on' : ''}`}>
                        <span className="pg-switch-thumb" />
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {face.kind === 'library' && (
                <button
                  type="button"
                  className="pg-add-course-btn sx-pressable"
                  onClick={() => showToast('Add a Course')}
                >
                  <Plus size={15} strokeWidth={2.1} aria-hidden="true" />
                  <span>Add a Course</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* ================= INSIDE A CLASS VIEW (look-1.md 5) ================= */}
        {face.kind === 'class' ? (
          <section className="pg-class-page">
            <div
              className={`pg-class-banner${openClassDef ? '' : ' is-other'}`}
              style={
                openClassDef
                  ? ({
                      ['--class-l' as string]: HUE_HEX[openClassDef.hue].light,
                      ['--class-d' as string]: HUE_HEX[openClassDef.hue].dark,
                    } as React.CSSProperties)
                  : undefined
              }
            >
              <div className="pg-class-banner-meta">
                {openClassSchool && (
                  <>
                    <PixelSchoolMark kind={openClassSchool.mark} size={20} onColor={true} dark={dark} />
                    <span>
                      {openClassSchool.name}, Grade {openClassDef?.grade}
                    </span>
                  </>
                )}
              </div>
              <div className="pg-class-banner-bottom">
                <h1 className="pg-class-banner-title">
                  {openClassDef ? openClassDef.name : 'Other Courses'}
                </h1>
                <p className="pg-class-banner-sub">
                  {openClassDef
                    ? `${openClassDef.teacher}. ${openClassDef.official ? `Official. Agreed by ${openClassSchool?.name}.` : `Unofficial, made by ${openClassDef.maker}.`}`
                    : `${openClassCourses.length} Courses in No Class`}
                </p>
              </div>
            </div>

            <div className="pg-class-topics">
              {openClassTopics.map(topic => {
                const isExpanded = Boolean(expandedTopics[`${face.classId}:${topic.id}`])
                const shownCards = isExpanded ? [...topic.active, ...topic.finished] : topic.active

                return (
                  <div key={topic.id} className="pg-class-topic">
                    <h2 className="pg-class-topic-title">{topic.name}</h2>
                    <div className="pg-wall-grid">
                      {shownCards.map(course => (
                        <div key={course.id} className="pg-static-card-cell">
                          <GatherCard
                            course={course}
                            inPocket={false}
                            inPile={false}
                            secondLine={course.dueLabel}
                            onOpen={c => showToast(`Opened ${c.name}`)}
                          />
                        </div>
                      ))}

                      {/* Per-topic finished pile in the next free place of the row */}
                      {topic.finished.length > 0 && (
                        <button
                          type="button"
                          className={`pg-topic-pile-card sx-pressable${isExpanded ? ' is-open' : ''}`}
                          onClick={() =>
                            setExpandedTopics(prev => ({
                              ...prev,
                              [`${face.classId}:${topic.id}`]: !isExpanded,
                            }))
                          }
                        >
                          <span className="pg-topic-pile-stack" aria-hidden="true">
                            <span className="pg-topic-pile-edge is-back2" />
                            <span className="pg-topic-pile-edge is-back1" />
                            <span className="pg-topic-pile-top">
                              <span className="pg-pile-pill">
                                {isExpanded ? 'Hide Finished' : `${topic.finished.length} Finished`}
                              </span>
                            </span>
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        ) : (
          /* ================= SHARED PERSISTENT STAGE (CLASSES / LIBRARY / SCHOOL) ================= */
          <div className="pg-stage" ref={stageRef}>
            {face.kind === 'classes' ? (
              <div className="pg-pockets-grid">
                {USER_CLASSES.map((cls, idx) => {
                  const school = SCHOOLS.find(s => s.id === cls.schoolId)!
                  const isFirstOfSchool =
                    idx === 0 || USER_CLASSES[idx - 1]!.schoolId !== cls.schoolId
                  const colorPair = HUE_HEX[cls.hue]
                  return (
                    <div key={cls.id} className="pg-pocket-cell">
                      <div className="pg-inline-heading-slot">
                        {isFirstOfSchool && (
                          <button
                            type="button"
                            className="pg-inline-school-heading"
                            onClick={() => {
                              setFace({ kind: 'school', schoolId: school.id })
                              setSchoolGrade('all')
                              setSubjectFilter(null)
                            }}
                          >
                            <PixelSchoolMark kind={school.mark} size={20} dark={dark} />
                            <span>{school.name}</span>
                            <ChevronRight size={14} strokeWidth={2.1} className="pg-heading-arrow" />
                          </button>
                        )}
                      </div>

                      <div
                        className="pg-pocket-box"
                        data-pocket-slot={cls.id}
                        style={
                          {
                            ['--class-l' as string]: colorPair.light,
                            ['--class-d' as string]: colorPair.dark,
                          } as React.CSSProperties
                        }
                      >
                        <div
                          className="pg-pocket-back"
                          ref={setPocketBackRef(cls.id)}
                          aria-hidden="true"
                        />
                        <div className="pg-pocket-front-layer" ref={setPocketFrontRef(cls.id)}>
                          <PocketFront
                            cls={cls}
                            school={school}
                            dark={dark}
                            hovered={hoveredPocket === cls.id}
                            onHoverChange={h => setHoveredPocket(h ? cls.id : null)}
                            onOpen={() => setFace({ kind: 'class', classId: cls.id })}
                            onMenuAction={showToast}
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}

                {(pocketCoursesMap.get('other')?.length ?? 0) > 0 && (
                  <div className="pg-pocket-cell">
                    <div className="pg-inline-heading-slot" />
                    <div className="pg-pocket-box is-other" data-pocket-slot="other">
                      <div
                        className="pg-pocket-back is-other"
                        ref={setPocketBackRef('other')}
                        aria-hidden="true"
                      />
                      <div className="pg-pocket-front-layer" ref={setPocketFrontRef('other')}>
                        <PocketFront
                          cls={null}
                          school={null}
                          otherCount={pocketCoursesMap.get('other')?.length ?? 0}
                          dark={dark}
                          hovered={hoveredPocket === 'other'}
                          onHoverChange={h => setHoveredPocket(h ? 'other' : null)}
                          onOpen={() => setFace({ kind: 'class', classId: 'other' })}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : face.kind === 'school' && schoolClassGroups ? (
              <div className="pg-school-groups">
                {schoolClassGroups.map(group => (
                  <section key={group.label} className="pg-school-group">
                    <h2 className="pg-school-group-heading">{group.label}</h2>
                    <div className="pg-wall-grid">
                      {group.items.map(c => (
                        <div key={c.id} className="pg-card-anchor" data-card-anchor={c.id} />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <div className="pg-wall-grid">
                {(face.kind === 'library' ? yourLibraryGridCourses : schoolLibraryOrdered).map(
                  c => (
                    <div key={c.id} className="pg-card-anchor" data-card-anchor={c.id} />
                  ),
                )}

                {/* Hide Finished: Physical Stacked Pile (look-1.md 6.5 + Planner A note #2) */}
                {showFinishedPile && (
                  <div className="pg-pile-slot" data-pile-anchor="finished">
                    {/* Always draw two quiet edges behind even a pile of 1 */}
                    <span className="pg-pile-back-edge is-b2" aria-hidden="true" />
                    <span className="pg-pile-back-edge is-b1" aria-hidden="true" />
                    <button
                      ref={pilePillRef}
                      type="button"
                      className="pg-pile-pill-btn sx-pressable"
                      data-testid="finished-pile-btn"
                      aria-label={`Show ${yourFinishedMatching.length} finished courses`}
                      onClick={() => setHideFinished(false)}
                    >
                      {yourFinishedMatching.length} Finished
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* SINGLE PERSISTENT LAYER OF ALBUM CARDS (100% GPU compositor FLIP) */}
            <div className="pg-cards-layer">
              {stageCourses.map(course => {
                const isPileMember = showFinishedPile && finishedIdSet.has(course.id)
                return (
                  <GatherCard
                    key={course.id}
                    ref={setCardRef(course.id)}
                    course={course}
                    inPocket={face.kind === 'classes'}
                    inPile={isPileMember}
                    secondLine={
                      face.kind === 'school' && schoolOrder !== 'by-class'
                        ? course.schoolClassLabel
                        : undefined
                    }
                    onOpen={c => showToast(`Opened ${c.name}`)}
                  />
                )
              })}
            </div>
          </div>
        )}
      </main>

      {/* ================= PHONE BOTTOM DOCK ================= */}
      <div className="pg-phone-dock-wrap">
        <nav className="pg-phone-dock" aria-label="Main">
          <button type="button" className="pg-phone-tab" onClick={() => showToast('Home')}>
            <HomeIcon size={19} strokeWidth={1.9} />
            <span>Home</span>
          </button>
          <button
            type="button"
            className="pg-phone-tab is-active"
            aria-current="page"
            onClick={() => setFace({ kind: 'classes' })}
          >
            <LayoutGrid size={19} strokeWidth={2.1} />
            <span>Classes</span>
          </button>
          <button type="button" className="pg-phone-tab" onClick={() => showToast('Profile')}>
            <User size={19} strokeWidth={1.9} />
            <span>Profile</span>
          </button>
        </nav>
      </div>

      {toast && (
        <div className="pg-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )

  return (
    <div className={`pg-root${phonePreview ? ' is-phone-stage' : ''}`}>
      {phonePreview ? (
        <div className="pg-phone-device-stage">
          <div className="pg-phone-bezel">
            <div className="pg-phone-notch" aria-hidden="true" />
            <div className="pg-phone-screen">{renderShell(true)}</div>
          </div>
        </div>
      ) : (
        renderShell(false)
      )}

      {/* Subtle Prototype Controls Bar for Planners and Builder L */}
      <aside className="pg-proto-bar" aria-label="Prototype Controls">
        <span className="pg-proto-tag">p1-gather</span>

        <button
          type="button"
          className={`pg-proto-btn${slow5x ? ' is-on' : ''}`}
          onClick={() => setSlow5x(s => !s)}
          title="Slow motion 5x to inspect gather, spread, and mid-flight reversal"
        >
          {slow5x ? 'Slow 5x On' : 'Slow 5x'}
        </button>

        <button
          type="button"
          className={`pg-proto-btn${stress60 ? ' is-on' : ''}`}
          onClick={() => setStress60(s => !s)}
          title="Toggle 24 vs 60 courses for Chromebook benchmark"
        >
          {stress60 ? '60 Courses' : '24 Courses'}
        </button>

        <button
          type="button"
          className="pg-proto-btn pg-proto-theme-btn"
          onClick={() => setDark(d => !d)}
        >
          {dark ? <Sun size={13} /> : <Moon size={13} />}
          <span>{dark ? 'Dark' : 'Light'}</span>
        </button>

        <button
          type="button"
          className="pg-proto-btn pg-proto-desk-only"
          onClick={() => setPhonePreview(p => !p)}
        >
          {phonePreview ? <Monitor size={13} /> : <Smartphone size={13} />}
          <span>{phonePreview ? 'Desk' : 'Phone 390'}</span>
        </button>
      </aside>
    </div>
  )
}
