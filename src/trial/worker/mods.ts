import type { WorkerModDescriptor } from './hostRuntime'

export const ALL_WORKER_MODS: Record<string, WorkerModDescriptor> = {
  badge: {
    id: 'mod.badge',
    name: 'Subject Badge',
    createWorker: () => new Worker(new URL('./mods/mod-badge.worker.ts', import.meta.url), { type: 'module' }),
  },
  cover: {
    id: 'mod.cover',
    name: 'Minimal Cover',
    createWorker: () => new Worker(new URL('./mods/mod-cover.worker.ts', import.meta.url), { type: 'module' }),
  },
  banner: {
    id: 'mod.banner',
    name: 'Study Banner',
    createWorker: () => new Worker(new URL('./mods/mod-banner.worker.ts', import.meta.url), { type: 'module' }),
  },
  'hide-add': {
    id: 'mod.hide-add',
    name: 'Hide Add Button',
    createWorker: () => new Worker(new URL('./mods/mod-hide-add.worker.ts', import.meta.url), { type: 'module' }),
  },
  'strip-tokens': {
    id: 'mod.strip-tokens',
    name: 'Cobalt Strip Tokens',
    createWorker: () =>
      new Worker(new URL('./mods/mod-strip-tokens.worker.ts', import.meta.url), { type: 'module' }),
  },
  crash: {
    id: 'mod.crash',
    name: 'Crash Mod',
    createWorker: () => new Worker(new URL('./mods/mod-crash.worker.ts', import.meta.url), { type: 'module' }),
  },
  loop: {
    id: 'mod.loop',
    name: 'Infinite Loop Mod',
    createWorker: () => new Worker(new URL('./mods/mod-loop.worker.ts', import.meta.url), { type: 'module' }),
  },
  'conflict-a': {
    id: 'mod.conflict-a',
    name: 'Cover Alpha',
    createWorker: () =>
      new Worker(new URL('./mods/mod-conflict-a.worker.ts', import.meta.url), { type: 'module' }),
  },
  'conflict-b': {
    id: 'mod.conflict-b',
    name: 'Cover Beta',
    createWorker: () =>
      new Worker(new URL('./mods/mod-conflict-b.worker.ts', import.meta.url), { type: 'module' }),
  },
}
