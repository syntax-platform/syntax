import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { ADMIN, sampleCourse, setText, setupHttp } from './helpers.ts'
import { publicMakerId } from '../src/users.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

it('derives course owner, maker, status and lastAi from the account and exposes only published courses on the public profile', async () => {
  const ann = 'user_profile_ann'
  const makerSet = await t.call('PUT', '/api/maker', ann, { displayName: 'Ann' })
  assert.equal(makerSet.status, 200)
  const makerId = makerSet.body.id as string
  assert.equal(makerSet.body.official, false)

  // Even if the course document claims author "Syntax", the server reports Ann and official: false.
  const draft = await t.call('POST', '/api/courses', ann, { course: { ...sampleCourse('draft-only'), author: 'Syntax' } })
  assert.equal(draft.status, 201)
  const published = await t.call('POST', '/api/courses', ann, { course: { ...sampleCourse('pub-one'), name: 'Published Slopes', author: 'Syntax' } })
  assert.equal(published.status, 201)

  const claude = await t.connect(ann, 'Claude')
  const aiEdit = await t.call('POST', `/api/courses/${published.body.id}/ops`, claude.tokens.access_token, {
    ops: [setText('steeper', 'compare', 'Written by Claude')],
  }, { 'x-syntax-run': 'run-claude-1' })
  assert.equal(aiEdit.status, 200)
  assert.equal(aiEdit.body.change.actor.aiName, 'Claude')
  assert.equal(typeof aiEdit.body.change.actor.connectionId, 'string')

  // Before publishing: both courses are draft, public profile lists nothing.
  const listBefore = await t.call('GET', '/api/courses', ann)
  assert.equal(listBefore.status, 200)
  const pubRowBefore = listBefore.body.courses.find((c: { id: string }) => c.id === published.body.id)
  const draftRowBefore = listBefore.body.courses.find((c: { id: string }) => c.id === draft.body.id)
  assert.equal(pubRowBefore.status, 'draft')
  assert.equal(pubRowBefore.lastAi, 'Claude')
  assert.equal(pubRowBefore.maker.name, 'Ann')
  assert.equal(pubRowBefore.maker.official, false)
  assert.equal(draftRowBefore.lastAi, null)

  const profileBefore = await t.call('GET', `/api/makers/${makerId}`)
  assert.equal(profileBefore.status, 200)
  assert.deepEqual(profileBefore.body.maker, { id: makerId, name: 'Ann', official: false })
  assert.deepEqual(profileBefore.body.courses, [])

  // Publish one course, then edit its draft name: profile shows the published snapshot, not the newer draft.
  const pubRes = await t.call('POST', `/api/courses/${published.body.id}/publish`, ann, { note: 'v1' })
  assert.equal(pubRes.status, 200)
  await t.call('POST', `/api/courses/${published.body.id}/ops`, ann, {
    ops: [{ op: 'course.rename', args: { name: 'Unpublished Draft Title' } }],
  })

  const read = await t.call('GET', `/api/courses/${published.body.id}`, ann)
  assert.equal(read.body.status, 'published')
  assert.deepEqual(read.body.maker, { id: makerId, name: 'Ann', official: false })

  const profileAfter = await t.call('GET', `/api/makers/${makerId}`)
  assert.equal(profileAfter.status, 200)
  assert.equal(profileAfter.body.courses.length, 1)
  assert.equal(profileAfter.body.courses[0].id, published.body.id)
  assert.equal(profileAfter.body.courses[0].name, 'Published Slopes')
  assert.equal(profileAfter.body.courses[0].number, 1)
  assert.doesNotMatch(JSON.stringify(profileAfter.body), /user_profile_ann/)

  // Only an official account (set by admin) gets the check mark and may use the name Syntax.
  const syntaxUser = 'user_syntax_official'
  await t.call('PUT', '/api/maker', syntaxUser, { displayName: 'Syntax Team' })
  const grant = await t.call('POST', '/api/admin/set_official', ADMIN, { personId: publicMakerId(syntaxUser), official: true })
  assert.equal(grant.status, 200)
  const renamed = await t.call('PUT', '/api/maker', syntaxUser, { displayName: 'Syntax' })
  assert.equal(renamed.status, 200)
  assert.equal(renamed.body.official, true)
  const syntaxProfile = await t.call('GET', `/api/makers/${renamed.body.id}`)
  assert.deepEqual(syntaxProfile.body.maker, { id: renamed.body.id, name: 'Syntax', official: true })

  // Unknown maker id returns 404.
  assert.equal((await t.call('GET', '/api/makers/does_not_exist')).status, 404)
})
