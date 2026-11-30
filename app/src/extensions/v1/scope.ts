// Scope: everything an extension adds is registered here and undone when it stops (spec 01
// section 6.2, the Obsidian Component pattern). Children are disposed first, then cleanups in
// reverse order. A cleanup that throws is reported and the rest still run.

export type Cleanup = () => void | Promise<void>

export interface CleanupFailure {
  label: string
  error: unknown
}

export class Scope {
  readonly #controller = new AbortController()
  readonly #cleanups: { label: string; run: Cleanup }[] = []
  readonly #children = new Set<Scope>()
  #disposed = false

  readonly label: string

  constructor(label: string) {
    this.label = label
  }

  get signal(): AbortSignal {
    return this.#controller.signal
  }

  get disposed(): boolean {
    return this.#disposed
  }

  get size(): number {
    return this.#cleanups.length + this.#children.size
  }

  /** Adds a cleanup. Returns a function that runs it early and forgets it. */
  add(run: Cleanup, label = 'cleanup'): () => void {
    if (this.#disposed) throw new Error(`${this.label} has stopped; nothing more can be registered.`)
    const item = { label, run }
    this.#cleanups.push(item)
    return () => {
      const index = this.#cleanups.indexOf(item)
      if (index === -1) return
      this.#cleanups.splice(index, 1)
      void Promise.resolve().then(run).catch(() => {})
    }
  }

  child(label: string): Scope {
    const child = new Scope(`${this.label} / ${label}`)
    this.#children.add(child)
    this.add(() => {
      this.#children.delete(child)
    }, `child ${label}`)
    return child
  }

  /** Never throws. Returns every cleanup that failed. */
  async dispose(): Promise<CleanupFailure[]> {
    if (this.#disposed) return []
    this.#disposed = true
    this.#controller.abort()
    const failures: CleanupFailure[] = []
    for (const child of [...this.#children]) failures.push(...(await child.dispose()))
    while (this.#cleanups.length) {
      const { label, run } = this.#cleanups.pop()!
      try {
        await run()
      } catch (error) {
        failures.push({ label, error })
      }
    }
    return failures
  }
}
