// A run as the rest of Syntax reads it, also when it was cut off before it could answer.
import { asRun, TIME_LIMIT, type RawRun, type RawTest, type Stopped } from '@syntax-platform/course/parts/code/run'
import type { Ended, Watch } from './box'
import type { RunProgress } from './language'

const CUT: Record<'late' | 'halted' | 'failed', Stopped> = {
  late: TIME_LIMIT,
  halted: { name: 'Halted', message: '', line: null },
  failed: { name: 'NoRunner', message: 'This browser did not let the code run. Reload the page and try again. If it happens again, update your browser.', line: null },
}

/** Keeps what a program said on its way, for when that is all there will be. */
export function gather(watch: Watch<RunProgress>) {
  const printed: string[] = []
  const tests: RawTest[] = []
  return {
    printed, tests,
    watch: { ...watch, onStep(step: RunProgress) {
      if (typeof step.line === 'string') printed.push(step.line)
      if (step.test) tests.push(step.test)
      watch.onStep?.(step)
    } },
  }
}

export const asRaw = (ended: Ended<RawRun>, { printed, tests }: Pick<RawRun, 'printed' | 'tests'>): RawRun =>
  'done' in ended ? asRun(ended.done) : { printed, more: false, stopped: CUT[ended.cut], tests }
