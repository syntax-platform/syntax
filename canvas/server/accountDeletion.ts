import { eq } from 'drizzle-orm'
import { accessWrite } from './accessReads.ts'
import { dropCanvas } from './actions.ts'
import { db } from './db/index.ts'
import {
  deleteCanvas as deleteStoredCanvas,
  deleteCanvasRowOnlyFor,
  deleteMemberships,
  readCanvasesOnlyFor,
} from './db/persist.ts'
import { liveActivities, liveActivityStarters } from './db/schema.ts'
import { dropPersonalAgents } from './customAgents.ts'
import { dropPersonalSkills } from './skills.ts'
import { store } from './store.ts'
import { removeMember as leaveWorkspace, workspaceIdsFor } from './workspaces.ts'

/**
 * Everything a user owns or belongs to, before better-auth removes the user
 * row (App Store rule 5.1.1(v) requires in-app account deletion). Canvases only
 * the user could reach are deleted; canvases shared with other people or living
 * in a workspace stay with them, with the user removed from the member list.
 */
export async function purgeUserData(userId: string): Promise<{ deletedCanvases: number }> {
  /* which canvases, and the invites, as Postgres has them: each is changed there first, awaited,
     then the copy this server holds follows (its viewers are told) */
  let deletedCanvases = 0
  for (const canvasId of await readCanvasesOnlyFor(userId)) {
    /* deleted only while still theirs alone: one moved into a workspace or shared meanwhile stays */
    const deleted = await accessWrite(deleteCanvasRowOnlyFor(canvasId, userId))
    if (!deleted) continue
    deletedCanvases += 1
    /* one this server does not hold: what it stored goes too */
    if (!dropCanvas(canvasId)) deleteStoredCanvas(canvasId)
  }
  for (const canvasId of await accessWrite(deleteMemberships(userId))) store.memberRemoved(canvasId, userId)
  for (const workspaceId of workspaceIdsFor(userId)) await leaveWorkspace(workspaceId, userId)
  await db.delete(liveActivities).where(eq(liveActivities.userId, userId))
  await db.delete(liveActivityStarters).where(eq(liveActivityStarters.userId, userId))
  await dropPersonalAgents(userId)
  await dropPersonalSkills(userId)
  return { deletedCanvases }
}
