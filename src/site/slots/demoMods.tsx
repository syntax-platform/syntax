import { useEffect, useState } from 'react'
import type { SyntaxChannel } from '../core/channel'
import { add, defineMod, registerMod, replace, wrap, type ModDefinition } from './registry'
import { Badge, CoverFrame, IslandCard } from './ui'
import './demoMods.css'

export const demoHomeIslandMod: ModDefinition = defineMod({
  id: 'demo.home-island',
  name: 'Study Focus Island',
  version: '0.1.0',
  contributions: [
    add(
      'home.islands@1',
      ({ courseCount, inProgressCount, onNavigate }) => {
        const subtitle =
          courseCount === 0
            ? 'Added by a dev test extension. Add a course to track your focus here.'
            : `${inProgressCount} in progress across ${courseCount} ${
                courseCount === 1 ? 'course' : 'courses'
              } in your Library.`
        return (
          <IslandCard
            title="Daily focus"
            subtitle={subtitle}
            badge={<Badge tone="accent">Extension</Badge>}
            action={
              <button
                type="button"
                className="sx-demo-island-btn sx-pressable"
                onClick={() => onNavigate('/library')}
              >
                Open Library
              </button>
            }
            data-testid="demo-home-island"
          >
            <div className="sx-demo-island-metrics">
              <Badge tone="subtle">Goal: 1 lesson today</Badge>
              <Badge tone="subtle">
                {inProgressCount > 0 ? 'Pick up where you left off' : 'Start something new'}
              </Badge>
            </div>
          </IslandCard>
        )
      },
      { order: 15 },
    ),
  ],
})

export const demoLibraryWrapperMod: ModDefinition = defineMod({
  id: 'demo.library-wrapper',
  name: 'Library Study Banner',
  version: '0.1.0',
  contributions: [
    wrap('library.grid@1', ({ model, children }) => (
      <div className="sx-demo-grid-wrapper" data-testid="demo-library-wrapper">
        <div className="sx-demo-grid-banner" data-testid="demo-library-banner">
          <span className="sx-demo-grid-banner-lead">
            <Badge tone="accent">Extension</Badge>
            <span>
              Study view: showing {model.count} of {model.total}{' '}
              {model.total === 1 ? 'course' : 'courses'}
            </span>
          </span>
          <Badge tone="subtle">Wrapped library.grid@1</Badge>
        </div>
        {children}
      </div>
    )),
  ],
})

export const demoCrashMod: ModDefinition = defineMod({
  id: 'demo.crash',
  name: 'Broken Demo Mod',
  version: '0.1.0',
  contributions: [
    replace('library.card.cover@1', () => {
      throw new Error('Demo cover renderer crashed')
    }),
    add('home.after-lead@1', () => {
      throw new Error('Demo home widget crashed')
    }),
  ],
})

/**
 * Triggers a non-eliminable infinite loop shortly after mount (inside the 3-second stability
 * heartbeat window) so initial render commits and localStorage flushes before the freeze.
 */
function PostMountInfiniteLoopTrigger() {
  const [ticks, setTicks] = useState(0)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      let spin = 1
      while (spin !== 0) {
        spin = ((spin + 1) & 0x7fffffff) | 1
      }
      setTicks(spin)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <span className="sx-sr-only" data-testid="demo-loop-armed">
      Loop armed ({ticks})
    </span>
  )
}

export const demoLoopMod: ModDefinition = defineMod({
  id: 'demo.loop',
  name: 'Infinite Loop Mod',
  version: '0.1.0',
  contributions: [
    add('library.before-grid@1', PostMountInfiniteLoopTrigger),
    add('home.after-lead@1', PostMountInfiniteLoopTrigger),
  ],
})

export const demoConflictAlphaMod: ModDefinition = defineMod({
  id: 'demo.conflict-a',
  name: 'Cover Alpha',
  version: '0.1.0',
  contributions: [
    replace('library.card.cover@1', ({ course }) => (
      <CoverFrame hue="blue" data-testid="demo-conflict-alpha-cover">
        <span className="sx-demo-cover-initial">{course.name.charAt(0).toUpperCase()}</span>
        <span className="sx-demo-cover-caption">Alpha cover</span>
      </CoverFrame>
    )),
  ],
})

export const demoConflictBetaMod: ModDefinition = defineMod({
  id: 'demo.conflict-b',
  name: 'Cover Beta',
  version: '0.1.0',
  contributions: [
    replace('library.card.cover@1', ({ course }) => (
      <CoverFrame hue="rose" data-testid="demo-conflict-beta-cover">
        <span className="sx-demo-cover-initial">{course.name.charAt(0).toUpperCase()}</span>
        <span className="sx-demo-cover-caption">Beta cover</span>
      </CoverFrame>
    )),
  ],
})

export const DEMO_MODS: Record<string, ModDefinition> = {
  island: demoHomeIslandMod,
  wrapper: demoLibraryWrapperMod,
  crash: demoCrashMod,
  loop: demoLoopMod,
  'conflict-a': demoConflictAlphaMod,
  'conflict-b': demoConflictBetaMod,
}

export function isDemoModsAllowed(channel: SyntaxChannel): boolean {
  return channel === 'dev' || channel === 'beta' || channel === 'local'
}

function readModsParam(query: string): string[] {
  const clean = query.startsWith('?') ? query.slice(1) : query
  if (!clean) return []
  const raw = new URLSearchParams(clean).get('mods')
  if (!raw) return []
  return raw
    .split(',')
    .map(part => part.trim().toLowerCase())
    .filter(Boolean)
}

export function parseDemoModKeys(search: string, hash = ''): string[] {
  const tokens: string[] = [...readModsParam(search)]
  const qIdx = hash.indexOf('?')
  if (qIdx >= 0) {
    tokens.push(...readModsParam(hash.slice(qIdx + 1)))
  }

  const expanded: string[] = []
  const seen = new Set<string>()
  const push = (key: string) => {
    if (!seen.has(key) && key in DEMO_MODS) {
      seen.add(key)
      expanded.push(key)
    }
  }

  for (const token of tokens) {
    if (token === 'demo') {
      push('island')
      push('wrapper')
    } else if (token === 'conflict') {
      push('conflict-a')
      push('conflict-b')
    } else {
      push(token)
    }
  }

  return expanded
}

export function installDevDemoMods(
  channel: SyntaxChannel,
  urlOverride?: { search?: string; hash?: string },
): () => void {
  if (!isDemoModsAllowed(channel)) return () => {}

  const search = urlOverride?.search ?? (typeof window !== 'undefined' ? window.location.search : '')
  const hash = urlOverride?.hash ?? (typeof window !== 'undefined' ? window.location.hash : '')
  const keys = parseDemoModKeys(search, hash)
  if (keys.length === 0) return () => {}

  const cleanups: Array<() => void> = []
  for (const key of keys) {
    const mod = DEMO_MODS[key]
    if (mod) {
      cleanups.push(registerMod(mod))
    }
  }

  return () => {
    for (const cleanup of cleanups) {
      cleanup()
    }
  }
}
