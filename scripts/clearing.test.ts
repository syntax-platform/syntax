import { expect, it } from 'vitest'
// @ts-expect-error a plain script without types
import { clearingIn } from './clearing.mjs'

const main = (pid: number) => ({ name: 'thread_name', ph: 'M', pid, tid: 1, args: { name: 'CrRendererMain' } })
const event = (name: string, ts: number, dur: number, more = {}) => ({ name, ph: 'X', pid: 1, tid: 1, ts: ts * 1000, dur: dur * 1000, args: {}, ...more })
const task = (src_file: string, ts: number, dur: number, more = {}) => event('ThreadControllerImpl::RunTask', ts, dur, { args: { src_file }, ...more })

it('counts what Chrome clears on the page itself, each moment once', () => {
  expect(clearingIn([
    main(1), main(2),
    task('cc/trees/proxy_impl.cc', 0, 100),
    event('MinorGC', 10, 5),
    event('V8.GC_SCAVENGER', 11, 3),
    task('v8/src/heap/cppgc-internal/sweeper.cc', 200, 20),
    task('v8/src/heap/incremental-marking-job.cc', 300, 10),
    event('V8.GCIncrementalMarking', 302, 6),
    task('v8/src/heap/sweeper.cc', 400, 50, { tid: 7 }),
    task('v8/src/heap/sweeper.cc', 400, 50, { pid: 2 }),
  ])).toBe(35)
})

it('says so when there is no page to read', () => {
  expect(() => clearingIn([])).toThrow('no page')
})
