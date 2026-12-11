import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  ACCOUNT_METADATA_LIMIT,
  SYNTAX_COURSES_METADATA_KEY,
  applyRemoteAccountCourses,
  attachCourse,
  extractRemoteAccountCourses,
  mergeAccountCourses,
  readStoredAccountCourses,
  saveCourseOnAccount,
} from '../../app/src/core/courseRecord.ts'
import { extractRemoteCloudPayload } from '../../app/src/core/cloudSchema.ts'

const lesson = {
  id: 'slope',
  title: 'Slope',
  pieces: [
    { id: 'meet', screen: 'A slope is how steep the line is.' },
    { id: 'try', screen: 'Move the point until the line matches.' },
  ],
}

function installMemoryStorage() {
  const mem = new Map()
  const storage = {
    getItem: key => (mem.has(key) ? mem.get(key) : null),
    setItem: (key, value) => {
      mem.set(key, String(value))
    },
    removeItem: key => {
      mem.delete(key)
    },
    clear: () => {
      mem.clear()
    },
    key: index => [...mem.keys()][index] ?? null,
    get length() {
      return mem.size
    },
  }
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  })
  return mem
}

describe('account course record', () => {
  let previousStorage

  beforeEach(() => {
    previousStorage = globalThis.localStorage
    installMemoryStorage()
  })

  afterEach(() => {
    if (previousStorage === undefined) delete globalThis.localStorage
    else globalThis.localStorage = previousStorage
  })

  it('attaches one public record of filled pieces', () => {
    const records = attachCourse(null, lesson, { now: '2026-12-11T00:00:00.000Z' })
    assert.equal(records.courses.length, 1)
    assert.equal(records.courses[0].visibility, 'public')
    assert.deepEqual(
      records.courses[0].pieces.map(piece => piece.id),
      ['meet', 'try'],
    )
    assert.equal(records.courses[0].updatedAt, '2026-12-11T00:00:00.000Z')
  })

  it('keeps a single record when the same course is attached again', () => {
    const first = attachCourse(null, lesson, { now: '2026-12-11T00:00:00.000Z' })
    const second = attachCourse(
      first,
      {
        ...lesson,
        title: 'Slope of a line',
        pieces: [{ id: 'meet', screen: 'Steepness, in words the student reads.' }],
      },
      { now: '2026-12-11T01:00:00.000Z' },
    )
    assert.equal(second.courses.length, 1)
    assert.equal(second.courses[0].title, 'Slope of a line')
    assert.equal(second.courses[0].pieces.length, 1)
    assert.equal(second.courses[0].visibility, 'public')
  })

  it('stays public unless set private, and a later attach can leave that choice', () => {
    const hidden = attachCourse(null, { ...lesson, visibility: 'private' }, { now: '2026-12-11T00:00:00.000Z' })
    assert.equal(hidden.courses[0].visibility, 'private')
    const again = attachCourse(hidden, lesson, { now: '2026-12-11T02:00:00.000Z' })
    assert.equal(again.courses[0].visibility, 'private')
    const opened = attachCourse(
      again,
      { ...lesson, visibility: 'public' },
      { now: '2026-12-11T03:00:00.000Z' },
    )
    assert.equal(opened.courses[0].visibility, 'public')
  })

  it('refuses a course that is not a list of filled pieces', () => {
    assert.throws(() => attachCourse(null, { ...lesson, pieces: [] }), /list of filled pieces/)
    assert.throws(
      () => attachCourse(null, { ...lesson, pieces: [{ id: 'meet', screen: '   ' }] }),
      /not filled/,
    )
    assert.throws(
      () =>
        attachCourse(null, {
          ...lesson,
          pieces: [
            { id: 'meet', screen: 'One screen.' },
            { id: 'meet', screen: 'The same screen again.' },
          ],
        }),
      /piece ids must be unique/,
    )
  })

  it('refuses a course that does not fit on the account', () => {
    assert.throws(
      () => attachCourse(null, lesson, { occupiedBytes: ACCOUNT_METADATA_LIMIT }),
      /does not fit on the Syntax account/,
    )
  })

  it('reads the same record from account metadata, not from the prefs payload', () => {
    const records = attachCourse(null, lesson, { now: '2026-12-11T00:00:00.000Z' })
    const metadata = {
      syntaxCloudV1: { v: 1, updatedAt: '2026-12-11T00:00:00.000Z', theme: 'light' },
      [SYNTAX_COURSES_METADATA_KEY]: records,
    }
    const prefs = extractRemoteCloudPayload(metadata)
    const courses = extractRemoteAccountCourses(metadata)
    assert.equal(prefs?.theme, 'light')
    assert.equal(prefs && SYNTAX_COURSES_METADATA_KEY in prefs, false)
    assert.equal(courses?.courses[0].id, 'slope')
    assert.equal(courses?.courses[0].pieces[1].screen, 'Move the point until the line matches.')
  })

  it('keeps the newer copy when the study app and the account both have the course', () => {
    const older = attachCourse(null, lesson, { now: '2026-12-11T00:00:00.000Z' })
    const newer = attachCourse(
      null,
      { ...lesson, title: 'Slope, revised' },
      { now: '2026-12-11T04:00:00.000Z' },
    )
    const merged = mergeAccountCourses(older, newer)
    assert.equal(merged.courses.length, 1)
    assert.equal(merged.courses[0].title, 'Slope, revised')
  })

  it('connect stores one course on the account and reads that same record back', () => {
    assert.throws(() => saveCourseOnAccount('  ', lesson), /Sign in to attach/)

    const accountId = 'user_maker'
    const attached = saveCourseOnAccount(accountId, lesson, { now: '2026-12-11T00:00:00.000Z' })
    assert.equal(attached.courses.length, 1)

    const metadata = { [SYNTAX_COURSES_METADATA_KEY]: attached }
    const loaded = applyRemoteAccountCourses(accountId, metadata)
    assert.equal(loaded.courses[0].title, 'Slope')
    assert.equal(loaded.courses[0].visibility, 'public')
    assert.deepEqual(
      readStoredAccountCourses(accountId).courses[0].pieces.map(piece => piece.screen),
      lesson.pieces.map(piece => piece.screen),
    )

    saveCourseOnAccount(
      accountId,
      { ...lesson, visibility: 'private', pieces: [{ id: 'meet', screen: 'Revised screen.' }] },
      { now: '2026-12-11T05:00:00.000Z' },
    )
    const reread = readStoredAccountCourses(accountId)
    assert.equal(reread.courses.length, 1)
    assert.equal(reread.courses[0].visibility, 'private')
    assert.equal(reread.courses[0].pieces[0].screen, 'Revised screen.')
  })
})
