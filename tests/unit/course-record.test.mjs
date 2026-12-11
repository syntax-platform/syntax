import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { clerkPrefsPayload, extractRemoteCloudPayload } from '../../app/src/core/cloudSchema.ts'
import {
  applySyncedAccountCourses,
  connectCourse,
  loadAccountLibrary,
  readAccountCourse,
} from '../../app/src/core/courseRecord.ts'

const accountId = 'user_maker'

const lesson = {
  id: 'slope',
  title: 'Slope',
  pieces: [
    { id: 'meet', screen: 'A slope is how steep the line is.' },
    { id: 'try', screen: 'Move the point until the line matches.' },
  ],
}

/** Lesson 1 is 406 lines, and about half of that is graph coefficients. */
function lessonSizedCourse() {
  const lines = []
  for (let i = 0; i < 406; i++) {
    lines.push(`point ${i}: m=${(i * 0.017).toFixed(4)}, b=${(-0.013 * i).toFixed(4)}`)
  }
  const graph = lines.join('\n')
  return {
    id: 'lesson-1',
    title: 'Lesson 1',
    pieces: [
      { id: 'meet', screen: graph },
      { id: 'try', screen: graph },
      { id: 'work', screen: graph },
      { id: 'alone', screen: 'Work this one alone.' },
    ],
  }
}

/** The account snapshot the sync merges. Not the prefs payload Clerk stores. */
function accountBytes(courses) {
  return {
    v: 1,
    updatedAt: '2026-12-11T00:00:00.000Z',
    courses,
  }
}

/**
 * A second client that has only those bytes. Its storage starts empty.
 * The prefs payload is the part that would be written to Clerk, and it does not hold the lesson.
 */
function freshClient(accountId, courses) {
  const synced = accountBytes(courses)
  const prefs = clerkPrefsPayload(synced)
  assert.equal(prefs.courses, undefined)
  assert.ok(JSON.stringify(prefs).length < 7200)
  assert.equal(JSON.stringify(prefs).includes('point '), false)
  installMemoryStorage()
  const remote = extractRemoteCloudPayload({ syntaxCloudV1: synced })
  assert.ok(remote?.courses)
  applySyncedAccountCourses(accountId, remote.courses)
  return remote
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

  it('connect writes one public course, and a later read returns it', () => {
    assert.throws(() => connectCourse('  ', lesson), /Sign in to attach/)

    connectCourse(accountId, lesson, { now: '2026-12-11T00:00:00.000Z' })
    const read = readAccountCourse(accountId, 'slope')
    assert.equal(read.visibility, 'public')
    assert.equal(read.title, 'Slope')
    assert.deepEqual(
      read.pieces.map(piece => piece.screen),
      lesson.pieces.map(piece => piece.screen),
    )

    connectCourse(
      accountId,
      { ...lesson, title: 'Slope of a line' },
      { now: '2026-12-11T01:00:00.000Z' },
    )
    const again = readAccountCourse(accountId, 'slope')
    assert.equal(again.title, 'Slope of a line')
    assert.equal(again.visibility, 'public')
    assert.equal(readAccountCourse(accountId, 'other'), null)
  })

  it('refuses an empty course', () => {
    assert.throws(
      () => connectCourse(accountId, { id: 'slope', title: 'Slope', pieces: [] }),
      /list of filled pieces/,
    )
    assert.throws(
      () => connectCourse(accountId, { id: 'slope', title: 'Slope', pieces: [{ id: 'meet', screen: '   ' }] }),
      /not filled/,
    )
    assert.equal(readAccountCourse(accountId, 'slope'), null)
    assert.deepEqual(loadAccountLibrary(accountId), [])
  })

  it('stays private once set, until connect sets it public', () => {
    connectCourse(accountId, { ...lesson, visibility: 'private' }, { now: '2026-12-11T00:00:00.000Z' })
    assert.equal(readAccountCourse(accountId, 'slope').visibility, 'private')
    connectCourse(accountId, lesson, { now: '2026-12-11T02:00:00.000Z' })
    assert.equal(readAccountCourse(accountId, 'slope').visibility, 'private')
    connectCourse(accountId, { ...lesson, visibility: 'public' }, { now: '2026-12-11T03:00:00.000Z' })
    assert.equal(readAccountCourse(accountId, 'slope').visibility, 'public')
  })

  it('round-trips a course the size of a real lesson', () => {
    const course = lessonSizedCourse()
    assert.ok(JSON.stringify(course).length > 7200)
    connectCourse(accountId, course, { now: '2026-12-11T00:00:00.000Z' })
    const carried = loadAccountLibrary(accountId)
    assert.ok(JSON.stringify(accountBytes(carried)).length > 7200)

    freshClient(accountId, carried)
    const first = loadAccountLibrary(accountId)
    const second = loadAccountLibrary(accountId)
    assert.equal(second.length, 1)
    assert.deepEqual(second[0], first[0])
    const read = readAccountCourse(accountId, 'lesson-1')
    assert.deepEqual(second[0], read)
    assert.equal(readAccountCourse('user_other', 'lesson-1'), null)
    assert.equal(read.title, 'Lesson 1')
    assert.equal(read.visibility, 'public')
    assert.equal(read.pieces.length, 4)
    assert.equal(read.pieces[0].screen, course.pieces[0].screen)
    assert.equal(read.pieces[0].screen.split('\n').length, 406)
    assert.equal(read.pieces[1].screen, course.pieces[1].screen)
    assert.equal(read.pieces[2].screen, course.pieces[2].screen)
    assert.equal(read.pieces[3].screen, 'Work this one alone.')
    assert.ok(JSON.stringify(read.pieces).length > 7200)
    assert.equal(JSON.parse(localStorage.getItem('syntax.account.v3:user_maker')).courses.length, 1)
  })

  it('opening the course reads the connected pieces on a second load', () => {
    const course = lessonSizedCourse()
    connectCourse(accountId, course, { now: '2026-12-11T00:00:00.000Z' })
    freshClient(accountId, loadAccountLibrary(accountId))

    const opened = readAccountCourse(accountId, 'lesson-1')
    const again = readAccountCourse(accountId, 'lesson-1')
    assert.equal(again.pieces.length, 4)
    assert.equal(again.pieces[0].screen.split('\n').length, 406)
    assert.equal(again.pieces[0].screen, course.pieces[0].screen)
    assert.equal(again.pieces[3].screen, 'Work this one alone.')
    assert.deepEqual(again, opened)
    assert.deepEqual(again, loadAccountLibrary(accountId).find(item => item.id === 'lesson-1'))
    assert.equal(readAccountCourse('user_other', 'lesson-1'), null)
    assert.equal(JSON.parse(localStorage.getItem('syntax.account.v3:user_maker')).courses.length, 1)
  })

  it('the study library includes the course on a second load of the account', () => {
    connectCourse(accountId, lesson, { now: '2026-12-11T00:00:00.000Z' })
    freshClient(accountId, loadAccountLibrary(accountId))

    const first = loadAccountLibrary(accountId)
    const second = loadAccountLibrary(accountId)
    assert.equal(second.length, 1)
    assert.equal(second[0].id, 'slope')
    assert.equal(second[0].title, 'Slope')
    assert.deepEqual(
      second[0].pieces.map(piece => piece.screen),
      lesson.pieces.map(piece => piece.screen),
    )
    assert.deepEqual(second[0], readAccountCourse(accountId, 'slope'))
    assert.deepEqual(second, first)
    assert.deepEqual(loadAccountLibrary('user_other'), [])
    assert.equal(JSON.parse(localStorage.getItem('syntax.account.v3:user_maker')).courses.length, 1)
  })
})
