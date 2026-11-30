// One generic registry class backs every registry (spec 01 section 6.3). Ids are
// "<owner>:<path>"; an extension can only register in its own namespace. A duplicate is refused
// loudly, because it is always a bug inside one extension (usually a leak across reloads).
// Readers subscribe; changes are coalesced into one notification per microtask.
import { formatIdentifier, isIdPath, type Identifier, type Owner } from '@syntax/api'

export class RegistrationError extends Error {
  readonly code: 'REGISTRY_ID_INVALID' | 'REGISTRY_DUPLICATE_ID'
  readonly values: Record<string, string>
  constructor(message: string, code: 'REGISTRY_ID_INVALID' | 'REGISTRY_DUPLICATE_ID', values: Record<string, string>) {
    super(message)
    this.name = 'RegistrationError'
    this.code = code
    this.values = values
  }
}

export interface RegistryEntry<T> {
  readonly id: Identifier
  readonly owner: Owner
  readonly value: T
  readonly seq: number
}

let globalSeq = 0

export class Registry<T> {
  readonly #entries = new Map<Identifier, RegistryEntry<T>>()
  readonly #listeners = new Set<() => void>()
  #version = 0
  #snapshot: readonly RegistryEntry<T>[] = []
  #pending = false

  readonly key: Identifier

  constructor(key: Identifier) {
    this.key = key
  }

  /** Registers under "<owner>:<path>". Returns a function that removes exactly this entry. */
  register(owner: Owner, path: string, value: T): { id: Identifier; dispose: () => void } {
    if (!isIdPath(path)) {
      throw new RegistrationError(`"${path}" is not a valid id.`, 'REGISTRY_ID_INVALID', { path })
    }
    const id = formatIdentifier(owner, path)
    const existing = this.#entries.get(id)
    if (existing) {
      throw new RegistrationError(`${id} is already registered.`, 'REGISTRY_DUPLICATE_ID', { id, owner: existing.owner, registry: this.key })
    }
    const entry: RegistryEntry<T> = { id, owner, value, seq: ++globalSeq }
    this.#entries.set(id, entry)
    this.#changed()
    return {
      id,
      dispose: () => {
        if (this.#entries.get(id) === entry) {
          this.#entries.delete(id)
          this.#changed()
        }
      },
    }
  }

  get(id: Identifier): T | undefined {
    return this.#entries.get(id)?.value
  }

  /** Stable array, sorted by registration order; changes identity only when the contents change. */
  entries(): readonly RegistryEntry<T>[] {
    return this.#snapshot
  }

  ownedBy(owner: Owner): Identifier[] {
    return [...this.#entries.values()].filter(entry => entry.owner === owner).map(entry => entry.id)
  }

  getVersion(): number {
    return this.#version
  }

  /** useSyncExternalStore-compatible subscription. */
  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  #changed() {
    this.#version++
    this.#snapshot = [...this.#entries.values()].sort((a, b) => a.seq - b.seq)
    if (this.#pending) return
    this.#pending = true
    queueMicrotask(() => {
      this.#pending = false
      for (const listener of [...this.#listeners]) {
        try {
          listener()
        } catch {
          // A broken subscriber must not stop the others.
        }
      }
    })
  }
}
