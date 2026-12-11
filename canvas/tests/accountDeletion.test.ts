import { beforeEach, expect, it, vi } from 'vitest'

const rig = vi.hoisted(() => ({
  onlyTheirs: [] as string[],
  invitedTo: [] as string[],
  workspaces: new Map<string, Set<string>>(),
  dbDeletes: 0,
}))
vi.mock('../server/db/persist.ts', () => {
  const noop = () => undefined
  return {
    deleteCanvas: noop,
    deleteCanvasRow: async () => {},
    deleteFrame: noop,
    deleteGuideline: noop,
    deleteToken: noop,
    deleteMember: noop,
    readCanvasesOnlyFor: async () => rig.onlyTheirs,
    deleteCanvasRowOnlyFor: async () => ({ onActor: false }),
    deleteMemberships: async () => rig.invitedTo,
    deleteReference: noop,
    saveCanvas: noop,
    saveCanvasCopy: noop,
    refreshAssetRefs: () => {},
    saveFrame: noop,
    saveGuideline: noop,
    saveToken: noop,
    saveMember: noop,
    saveReference: noop,
  }
})
vi.mock('../server/db/index.ts', () => ({
  db: {
    delete: () => ({
      where: async () => {
        rig.dbDeletes += 1
      },
    }),
  },
}))
vi.mock('../server/workspaces.ts', () => ({
  workspaceIdsFor: (userId: string) => [...rig.workspaces].filter(([, m]) => m.has(userId)).map(([id]) => id),
  removeMember: (workspaceId: string, userId: string) => rig.workspaces.get(workspaceId)?.delete(userId) ?? false,
}))
import { store } from '../server/store.ts'
import { purgeUserData } from '../server/accountDeletion.ts'

beforeEach(() => {
  for (const canvas of [...store.canvases.values()]) store.deleteCanvas(canvas.id)
  rig.onlyTheirs = []
  rig.invitedTo = []
  rig.workspaces.clear()
  rig.dbDeletes = 0
  vi.clearAllMocks()
})

/* which canvases is Postgres's answer (tests/accessFromDatabase.server.test.ts): here, memory follows it */
it('deletes the canvases nobody else can reach, and takes the user off the rest', async () => {
  const mine = store.createCanvas('Private board', 'alice')
  const shared = store.createCanvas('Shared board', 'alice')
  await store.addMember(shared.id, 'bob', 'alice')
  const inWorkspace = store.createCanvas('Team board', 'alice', 'ws1')
  const theirs = store.createCanvas("Bob's board", 'bob')
  await store.addMember(theirs.id, 'alice', 'bob')
  rig.workspaces.set('ws1', new Set(['alice', 'bob']))
  rig.onlyTheirs = [mine.id]
  rig.invitedTo = [theirs.id]

  const result = await purgeUserData('alice')

  expect(result.deletedCanvases).toBe(1)
  expect(store.getCanvas(mine.id)).toBeUndefined()
  expect(store.getCanvas(shared.id)).toBeDefined()
  expect(store.getCanvas(inWorkspace.id)).toBeDefined()
  expect(store.getCanvas(theirs.id)?.memberIds ?? []).not.toContain('alice')
  expect(rig.workspaces.get('ws1')?.has('alice')).toBe(false)
  expect(rig.workspaces.get('ws1')?.has('bob')).toBe(true)
  // the person's own custom agents and their changes to the built-in ones, their own skills
  expect(rig.dbDeletes).toBe(5)
})
