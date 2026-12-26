// Holds Java's compiler, which takes long to start. What it makes is a stranger's program, and runs in a thread that can
// be ended without the compiler.
import { FIRST_JAVA, RUN_CLASS, runJava, type JavaJob } from '../languages/java/program.js'
import { TIME_LIMIT } from '../parts/code/run.js'
import { javaHere } from './engines-java.js'
import { startJava } from './program.js'
import { works } from './thread.js'

const java = javaHere(['compiler', 'library', 'classes'])
await java.start()
// The first program takes the longest to make. That is not a course's time.
await java.make({ main: RUN_CLASS, files: FIRST_JAVA })

class Late extends Error {}
works('making', async ({ limit, ...job }: JavaJob & { limit: number }) => {
  try {
    return await runJava(job, {
      make: files => java.make({ files, main: RUN_CLASS }),
      async run(made, starts, hear) {
        const all = startJava({ made, starts }, limit)
        if (!all) throw new Late()
        all.forEach((ran, start) => hear(start, ran))
      },
    })
  } catch (error) {
    if (error instanceof Late) return { printed: [], more: false, stopped: TIME_LIMIT, tests: [] }
    throw error
  }
})
