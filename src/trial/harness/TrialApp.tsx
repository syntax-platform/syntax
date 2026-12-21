import { useEffect, useMemo, useState } from 'react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { SiteFrame } from '../../site/frame/SiteFrame'
import { parseSiteRoute } from '../../site/frame/routeState'
import { buildLibraryCoursesFromSamples } from '../../site/library/libraryData'
import { LibraryPage } from '../../site/library/LibraryPage'
import { PartsLibraryPage } from '../parts/LibraryPage'
import { initPartsBootGuard, registerMod, resetPartsRegistry } from '../parts/foundation'
import { ALL_PARTS_MODS } from '../parts/mods'
import partsCold1 from '../parts/cold-mod1'
import partsCold2 from '../parts/cold-mod2'
import partsCold3 from '../parts/cold-mod3'
import partsCold4 from '../parts/cold-mod4'
import { TreeLibraryPage } from '../tree/LibraryPage'
import { initTreeBootGuard, registerTreeModule, resetTreeRegistry } from '../tree/foundation'
import { ALL_TREE_MODS } from '../tree/mods'
import treeCold1 from '../tree/cold-mod1'
import treeCold2 from '../tree/cold-mod2'
import treeCold3 from '../tree/cold-mod3'
import treeCold4 from '../tree/cold-mod4'
import { WorkerLibraryPage } from '../worker/LibraryPage'
import {
  initWorkerSafeMode,
  registerWorkerMod,
  resetWorkerRegistry,
  type WorkerModDescriptor,
} from '../worker/hostRuntime'
import { ALL_WORKER_MODS } from '../worker/mods'

const COLD_PARTS_MODS = {
  cold1: partsCold1,
  cold2: partsCold2,
  cold3: partsCold3,
  cold4: partsCold4,
}
const COLD_TREE_MODS = {
  cold1: treeCold1,
  cold2: treeCold2,
  cold3: treeCold3,
  cold4: treeCold4,
}
const COLD_WORKER_MODS: Record<string, WorkerModDescriptor> = {
  cold1: {
    id: 'cold.mod1',
    name: 'Cold Mod 1',
    createWorker: () => new Worker(new URL('../worker/cold-mod1.ts', import.meta.url), { type: 'module' }),
  },
  cold2: {
    id: 'cold.mod2',
    name: 'Cold Mod 2',
    createWorker: () => new Worker(new URL('../worker/cold-mod2.ts', import.meta.url), { type: 'module' }),
  },
  cold3: {
    id: 'cold.mod3',
    name: 'Cold Mod 3',
    createWorker: () => new Worker(new URL('../worker/cold-mod3.ts', import.meta.url), { type: 'module' }),
  },
  cold4: {
    id: 'cold.mod4',
    name: 'Cold Mod 4',
    createWorker: () => new Worker(new URL('../worker/cold-mod4.ts', import.meta.url), { type: 'module' }),
  },
}

export type TrialOption = 'baseline' | 'parts' | 'tree' | 'worker'

function parseParams(): {
  option: TrialOption
  count: number
  modIds: string[]
  safe: boolean
  initialPath: string
} {
  const params = new URLSearchParams(window.location.search)
  const rawOption = params.get('option')
  const option: TrialOption =
    rawOption === 'parts' || rawOption === 'tree' || rawOption === 'worker'
      ? rawOption
      : 'baseline'
  const count = Math.max(0, Number.parseInt(params.get('count') ?? '12', 10) || 12)
  const rawMods = params.get('mods')?.trim() ?? ''
  const modIds = rawMods ? rawMods.split(',').map(s => s.trim()).filter(Boolean) : []
  const safe = params.get('safe') === '1'
  const show = params.get('show')
  const initialPath = show ? `/library?show=${encodeURIComponent(show)}` : '/library'
  return { option, count, modIds, safe, initialPath }
}

declare global {
  interface Window {
    __TRIAL_START_MS?: number
    __TRIAL_MOUNT_MS?: number
  }
}

export function TrialApp() {
  const config = useMemo(parseParams, [])
  const courses = useMemo(() => buildLibraryCoursesFromSamples(config.count), [config.count])
  const loc = useMemo(() => memoryLocation({ path: config.initialPath }), [config.initialPath])
  const [searchValue, setSearchValue] = useState('')
  const [navLog, setNavLog] = useState<string[]>([])
  const [modsLoaded, setModsLoaded] = useState(false)

  useEffect(() => {
    resetPartsRegistry()
    resetTreeRegistry()
    resetWorkerRegistry()

    const cleanups: Array<() => void> = []

    if (config.option === 'parts') {
      initPartsBootGuard()
      for (const id of config.modIds) {
        const mod = ALL_PARTS_MODS[id] ?? COLD_PARTS_MODS[id as keyof typeof COLD_PARTS_MODS]
        if (mod) cleanups.push(registerMod(mod))
      }
    } else if (config.option === 'tree') {
      initTreeBootGuard()
      for (const id of config.modIds) {
        const mod = ALL_TREE_MODS[id] ?? COLD_TREE_MODS[id as keyof typeof COLD_TREE_MODS]
        if (mod) cleanups.push(registerTreeModule(mod))
      }
    } else if (config.option === 'worker') {
      initWorkerSafeMode()
      for (const id of config.modIds) {
        const mod = ALL_WORKER_MODS[id] ?? COLD_WORKER_MODS[id]
        if (mod) cleanups.push(registerWorkerMod(mod))
      }
    }

    setModsLoaded(true)
    return () => {
      for (const fn of cleanups) fn()
    }
  }, [config])

  useEffect(() => {
    if (modsLoaded && window.__TRIAL_MOUNT_MS === undefined) {
      requestAnimationFrame(() => {
        window.__TRIAL_MOUNT_MS = performance.now() - (window.__TRIAL_START_MS ?? 0)
      })
    }
  }, [modsLoaded])

  const route = parseSiteRoute('/library')
  const onNavigate = (path: string) => {
    setNavLog(prev => [...prev, path])
    loc.navigate(path)
  }

  const pageProps = {
    searchValue,
    onSearchChange: setSearchValue,
    onNavigate,
    onSearchAllOfSyntax: () => setNavLog(prev => [...prev, 'search-all']),
    coursesOverride: courses,
  }

  return (
    <Router hook={loc.hook} searchHook={loc.searchHook}>
      <SiteFrame
        route={route}
        settingsOrigin={{ label: 'Library', path: '/library', phoneTab: 'library' }}
        isFullscreenLesson={false}
        searchValue={searchValue}
        onSearchChange={setSearchValue}
        onNavigate={onNavigate}
        account={null}
        channel="dev"
        logoTargetPath="/library"
        startedWithoutExtensions={config.safe}
        notice={null}
        onDismissNotice={() => {}}
      >
        <div data-testid="trial-root" data-option={config.option} data-nav-count={navLog.length}>
          {modsLoaded &&
            (config.option === 'baseline' ? (
              <LibraryPage {...pageProps} />
            ) : config.option === 'parts' ? (
              <PartsLibraryPage {...pageProps} />
            ) : config.option === 'tree' ? (
              <TreeLibraryPage {...pageProps} />
            ) : (
              <WorkerLibraryPage {...pageProps} />
            ))}
        </div>
      </SiteFrame>
    </Router>
  )
}
