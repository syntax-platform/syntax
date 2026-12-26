import { runHere, startHere } from './engines.js'
import type { Ran } from '../languages/java/program.js'
import type { RawRun } from '../parts/code/run.js'
import { RUN_MS, type JavaStarts, type Program } from './program.js'
import { works } from './thread.js'

// The first run of an engine is slow. That is not the program's time.
runHere({ language: 'javascript', source: 'const one = () => 1', tests: [{ run: 'one()', gives: 1 }], workMs: RUN_MS })
runHere({ language: 'python', source: 'def one():\n    return 1', tests: [{ run: 'one()', gives: 1 }], workMs: RUN_MS })
works<Program | JavaStarts, RawRun | Ran[]>('running', job => ('made' in job ? startHere(job) : runHere(job)))
