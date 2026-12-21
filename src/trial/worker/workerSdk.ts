import type {
  HostToWorkerMessage,
  UiNode,
  UiStyle,
  WorkerHideableId,
  WorkerManifest,
  WorkerPartId,
  WorkerSlotId,
  WorkerTargetId,
  WorkerTargetModels,
  WorkerToHostMessage,
  WorkerTokenId,
  WorkerTokenMap,
} from './protocol'

export const ui = {
  box(props: { testId?: string; className?: string; style?: UiStyle }, ...children: UiNode[]): UiNode {
    return { type: 'box', ...props, children }
  },
  stack(props: { testId?: string; style?: UiStyle }, ...children: UiNode[]): UiNode {
    return { type: 'stack', ...props, children }
  },
  row(props: { testId?: string; style?: UiStyle }, ...children: UiNode[]): UiNode {
    return { type: 'row', ...props, children }
  },
  text(text: string, props?: { testId?: string; style?: UiStyle }): UiNode {
    return { type: 'text', text, ...props }
  },
  badge(text: string, props?: { testId?: string; tone?: 'neutral' | 'accent' }): UiNode {
    return { type: 'badge', text, ...props }
  },
  banner(text: string, props?: { testId?: string }): UiNode {
    return { type: 'banner', text, ...props }
  },
  cover(props: {
    heading: string
    subtext?: string
    background?: string
    color?: string
    testId?: string
  }): UiNode {
    return { type: 'cover', ...props }
  },
  outlet(): UiNode {
    return { type: 'outlet' }
  },
}

export interface WorkerModSpec {
  id: string
  name: string
  add?: { [K in WorkerSlotId]?: (model: WorkerTargetModels[K]) => UiNode | null }
  replace?: { [K in WorkerPartId]?: (model: WorkerTargetModels[K]) => UiNode | null }
  wrap?: { [K in WorkerPartId]?: (model: WorkerTargetModels[K]) => UiNode }
  hide?: WorkerHideableId[]
  tokens?: Partial<Record<WorkerTokenId, WorkerTokenMap>>
}

export function defineWorkerMod(spec: WorkerModSpec): WorkerModSpec {
  const manifest: WorkerManifest = {
    id: spec.id,
    name: spec.name,
    add: Object.keys(spec.add ?? {}) as WorkerSlotId[],
    replace: Object.keys(spec.replace ?? {}) as WorkerPartId[],
    wrap: Object.keys(spec.wrap ?? {}) as WorkerPartId[],
    hide: spec.hide ?? [],
    tokens: spec.tokens ?? {},
  }

  const workerGlobal = globalThis as unknown as {
    onmessage: ((ev: MessageEvent<HostToWorkerMessage>) => void) | null
    postMessage: (msg: WorkerToHostMessage) => void
  }

  if (typeof workerGlobal.postMessage === 'function') {
    workerGlobal.onmessage = (ev: MessageEvent<HostToWorkerMessage>) => {
      const msg = ev.data
      if (msg.type === 'INIT') {
        workerGlobal.postMessage({ type: 'READY', manifest })
        return
      }
      if (msg.type === 'RENDER_BATCH') {
        try {
          const table =
            msg.op === 'add'
              ? (spec.add as Record<string, ((m: any) => UiNode | null) | undefined>)
              : msg.op === 'replace'
                ? (spec.replace as Record<string, ((m: any) => UiNode | null) | undefined>)
                : (spec.wrap as Record<string, ((m: any) => UiNode | null) | undefined>)
          const fn = table?.[msg.target]
          const results = msg.items.map(item => ({
            key: item.key,
            node: fn ? fn(item.model) : null,
          }))
          workerGlobal.postMessage({ type: 'RESULT_BATCH', reqId: msg.reqId, results })
        } catch (err) {
          workerGlobal.postMessage({
            type: 'ERROR',
            reqId: msg.reqId,
            target: msg.target as WorkerTargetId,
            message: err instanceof Error ? err.message : String(err),
          })
        }
      }
    }
  }

  return spec
}
