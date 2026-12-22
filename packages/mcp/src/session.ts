// An MCP session holds nothing on the server: its id says all there is to know. So a deploy, a restart
// or a second server never ends the conversation a person is having with their AI.
import { createHash, randomUUID } from 'node:crypto'

/** `drawsCards`: the host said, when it connected, that it shows MCP Apps cards. */
export interface Session { id: string; drawsCards: boolean }

const SHAPE = /^syn1-(card|text)-[0-9a-f]{32}$/

export function newSession(drawsCards: boolean): Session {
  return { id: `syn1-${drawsCards ? 'card' : 'text'}-${randomUUID().replaceAll('-', '')}`, drawsCards }
}

export function readSession(id: string): Session | null {
  const match = SHAPE.exec(id)
  return match && { id, drawsCards: match[1] === 'card' }
}

/** One session is one run. The connection is part of it, so the same id sent by another connection is another run. */
export function runOf(session: Session, connectionId: string): string {
  return `mcp_${createHash('sha256').update(`${session.id} ${connectionId}`).digest('hex').slice(0, 32)}`
}
