import { runHere } from './engines.js'
import { RUN_MS, type Program } from './program.js'
import { works } from './thread.js'

// The first run of an engine is slow. That is not the program's time.
runHere({ language: 'javascript', source: 'const one = () => 1', tests: [{ run: 'one()', gives: 1 }], workMs: RUN_MS })
runHere({ language: 'python', source: 'def one():\n    return 1', tests: [{ run: 'one()', gives: 1 }], workMs: RUN_MS })
works(runHere)
