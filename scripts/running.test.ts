import { describe, expect, test } from 'vitest'
// @ts-expect-error A script without types.
import { PARTS, STATES } from './running/parts.mjs'
// @ts-expect-error A script without types.
import { go, inOrder, planTo, readAll } from './running/runner.mjs'
// @ts-expect-error A script without types.
import { endsOn } from './running/railway.mjs'

/** Three parts that stand on each other, and one nobody can change. `breaks` is a part that does not do as it is told. */
function pretend(at: Record<string, string>, breaks?: { part: string; hurts?: string }) {
  const asked: string[] = []
  const part = (id: string, needs: string[] = []) => ({
    needs, states: { on: 'on', off: 'off' }, seconds: 10,
    read: async () => at[id],
    set: async (state: string) => {
      asked.push(`${id} ${state}`)
      if (breaks?.part === id && !breaks.hurts && state === 'on') return
      at[id] = state
      if (breaks?.part === id && breaks.hurts) at[breaks.hurts] = state === 'on' ? 'off' : 'on'
    },
  })
  const parts = { voice: part('voice', ['server']), server: part('server', ['database']), database: part('database'), stable: { states: { on: 'open', off: 'closed' }, read: async () => at.stable, fixed: 'Only the owner opens it.' } }
  const plan = async (wanted: Record<string, string>) => planTo(parts, await readAll(parts, {}), wanted) as { id: string }[]
  const run = async (wanted: Record<string, string>) => go(parts, {}, await plan(wanted), { wait: async () => {} })
  return { at, asked, parts, plan, run }
}
const all = (state: string) => ({ voice: state, server: state, database: state, stable: 'off' })

describe("what's running", () => {
  test('comes on from the ground up and goes off from the top down', async () => {
    const { asked, run } = pretend(all('off'))
    expect(await run({ voice: 'on', server: 'on', database: 'on' })).toEqual({ ok: true })
    expect(asked.splice(0)).toEqual(['database on', 'server on', 'voice on'])
    await run({ database: 'off', voice: 'off', server: 'off' })
    expect(asked).toEqual(['voice off', 'server off', 'database off'])
  })

  test('the same again changes nothing', async () => {
    const { asked, run, plan } = pretend(all('off'))
    await run({ database: 'on' })
    expect(await plan({ database: 'on' })).toEqual([])
    await run({ database: 'on' })
    expect(asked).toEqual(['database on'])
  })

  test('nothing is turned on without what it needs, or off from under what stands on it', async () => {
    await expect(pretend(all('off')).plan({ voice: 'on' })).rejects.toThrow('voice needs server')
    await expect(pretend(all('on')).plan({ server: 'off' })).rejects.toThrow('voice needs server')
  })

  test('when one fails, all that was changed is put back, and it says so', async () => {
    const { at, run } = pretend(all('off'), { part: 'voice' })
    const { ok, problem } = await run({ database: 'on', server: 'on', voice: 'on' })
    expect(ok).toBe(false)
    expect(problem).toBe('voice would not go to "on" (it is still off). Everything I changed is as it was.')
    expect(at).toEqual(all('off'))
  })

  test('a change that breaks its neighbour is put back too', async () => {
    const { at, run } = pretend({ ...all('on'), voice: 'off' }, { part: 'voice', hurts: 'server' })
    expect((await run({ voice: 'on' })).problem).toContain('server did not stay as it was')
    expect(at).toEqual({ ...all('on'), voice: 'off' })
  })

  test('what may not be changed, or cannot be seen, stops all of it before anything is touched', async () => {
    const { asked, parts, run } = pretend(all('off'))
    await expect(run({ database: 'on', stable: 'on' })).rejects.toThrow('Only the owner opens it.')
    parts.server.read = async () => { throw new Error('no key') }
    await expect(run({ database: 'on', server: 'on' })).rejects.toThrow('no key')
    await expect(run({ nothing: 'on' })).rejects.toThrow('There is no part called nothing')
    expect(asked).toEqual([])
  })

  test('every state names every part, in a state that part has, with all it needs', () => {
    expect(inOrder(PARTS)).toHaveLength(Object.keys(PARTS).length)
    for (const { parts } of Object.values(STATES) as { parts: Record<string, string> }[]) {
      expect(Object.keys(parts).sort()).toEqual(Object.keys(PARTS).sort())
      const now = Object.fromEntries(Object.entries(parts).map(([id, state]) => [id, { state }]))
      expect(planTo(PARTS, now, parts)).toEqual([])
    }
  })

  test('the state stable is refused while the owner has not opened it', () => {
    const now = Object.fromEntries(Object.entries(STATES.beta.parts).map(([id, state]) => [id, { state }]))
    expect(() => planTo(PARTS, now, STATES.stable.parts)).toThrow('Only the owner')
  })

  test('the trial ends when the credit is spent or its days are over, and a plan has no end', () => {
    const at = (money: object, perDay: number) => (endsOn(money, perDay, 0) as Date | null)?.getTime()
    const DAY = 86_400_000
    expect(at({ credit: 2, trialDays: 18 }, 0.2)).toBe(10 * DAY)
    expect(at({ credit: 20, trialDays: 18 }, 0.2)).toBe(18 * DAY)
    expect(at({ credit: 2, trialDays: null }, 0.2)).toBeUndefined()
  })
})
