import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { sql } from 'drizzle-orm'
import { setContributor } from '../src/contributors.ts'
import { setupHttp } from './helpers.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

const named = async (id: string, displayName: string) => (await t.call('PUT', '/api/maker', id, { displayName })).body.id as string
const all = async () => (await t.call('GET', '/api/contributors')).body.contributors

it('ties a name on GitHub to one account, shows it to everybody, and lets go of it again', async () => {
  const ann = await named('user_ann', 'Ann')
  await named('user_bo', 'Bo')
  assert.deepEqual(await all(), [])

  assert.deepEqual(await setContributor(t.db, 'user_ann', ' @Octo-Cat '), { ok: true, github: 'Octo-Cat' })
  assert.deepEqual(await all(), [{ github: 'Octo-Cat', maker: { id: ann, name: 'Ann', official: false } }])
  assert.equal((await t.call('GET', `/api/makers/${ann}`)).body.maker.github, 'Octo-Cat')
  assert.equal((await t.call('GET', '/api/maker', 'user_ann')).body.github, 'Octo-Cat')

  const taken = await setContributor(t.db, 'user_bo', 'octo-cat')
  assert.equal(!taken.ok && taken.status, 409)
  assert.equal((await setContributor(t.db, 'user_ann', 'octo-cat')).ok, true)

  assert.equal((await setContributor(t.db, 'user_ann', null)).ok, true)
  assert.deepEqual(await all(), [])
  assert.equal((await setContributor(t.db, 'user_bo', 'octo-cat')).ok, true)
})

it('refuses what cannot be a name on GitHub, and an account that is not there', async () => {
  for (const name of ['', '@', '-ann', 'ann-', 'a--b', 'ann lee', 'a/b', 'a'.repeat(40)]) {
    const answer = await setContributor(t.db, 'user_ann', name)
    assert.equal(!answer.ok && answer.status, 422, name)
  }
  const nobody = await setContributor(t.db, 'user_nobody', 'octo')
  assert.equal(!nobody.ok && nobody.status, 404)
})

it('leaves out an account with no public profile', async () => {
  await named('user_cy', 'Cy')
  await setContributor(t.db, 'user_cy', 'cy')
  await t.db.execute(sql`update users set banned_until = now() + interval '1 day' where id = 'user_cy'`)
  assert.equal((await all()).some((one: { github: string }) => one.github === 'cy'), false)
})
