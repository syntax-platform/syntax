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

/** Lesson ids from Curves in Motion on origin/next at 8f2a375. The study app already renders each graph. */
const curvesInMotion = {
  id: 'sample-curves-and-motion',
  title: 'Curves in Motion',
  visibility: 'public',
  pieces: [
    { id: 'cm-1' },
    { id: 'cm-2' },
    { id: 'cm-3' },
    { id: 'cm-4' },
    { id: 'cm-5' },
    { id: 'cm-6' },
    { id: 'cm-7' },
    { id: 'cm-8' },
  ],
}

const slopeOfALine = {
  id: 'slope-of-a-line',
  title: 'Slope of a Line',
  visibility: 'private',
  pieces: [
    { id: 'rise-over-run', screen: 'Rise over run: slope is rise divided by run.' },
    { id: 'positive-and-negative', screen: 'Positive and negative: climbing versus falling.' },
    {
      id: 'flat-and-vertical',
      screen: 'Flat and vertical: slope 0, and a vertical line with no slope.',
    },
  ],
}

/**
 * The unsafeMetadata object pushCloudSnapshotToClerk would write.
 * That function stores clerkPrefsPayload at syntaxCloudV1.
 */
function clerkBytesPushWouldWrite(courses) {
  const snapshot = {
    v: 1,
    updatedAt: '2026-12-11T00:00:00.000Z',
    courses,
  }
  const syntaxCloudV1 = clerkPrefsPayload(snapshot)
  return {
    snapshotBytes: JSON.stringify(snapshot).length,
    payloadBytes: JSON.stringify(syntaxCloudV1).length,
    unsafeMetadata: { syntaxCloudV1 },
  }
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

  it('the 38869-byte lesson still does not fit in the account write', () => {
    const course = lessonSizedCourse()
    connectCourse(accountId, course, { now: '2026-12-11T00:00:00.000Z' })
    const carried = loadAccountLibrary(accountId)
    const written = clerkBytesPushWouldWrite(carried)

    assert.equal(JSON.stringify(carried[0]).length, 38869)
    assert.equal(carried[0].pieces[0].screen.split('\n').length, 406)
    assert.ok(written.snapshotBytes > 8192)
    assert.ok(written.payloadBytes < 7200)
    assert.equal(written.unsafeMetadata.syntaxCloudV1.courses, undefined)
    assert.equal(JSON.stringify(written.unsafeMetadata).includes('point 0'), false)

    installMemoryStorage()
    const remote = extractRemoteCloudPayload(written.unsafeMetadata)
    assert.equal(remote.courses, undefined)
    assert.equal(readAccountCourse(accountId, 'lesson-1'), null)
    assert.equal(readAccountCourse('user_other', 'lesson-1'), null)
  })

  it('a second client reads Slope of a Line from the account write', () => {
    connectCourse(accountId, slopeOfALine, { now: '2026-12-11T00:00:00.000Z' })
    const carried = loadAccountLibrary(accountId)
    const written = clerkBytesPushWouldWrite(carried)
    const stored = written.unsafeMetadata.syntaxCloudV1

    assert.equal(stored.courses.length, 1)
    assert.equal(stored.courses[0].title, 'Slope of a Line')
    assert.equal(stored.courses[0].visibility, 'private')
    assert.deepEqual(
      stored.courses[0].pieces.map(piece => piece.screen),
      slopeOfALine.pieces.map(piece => piece.screen),
    )
    assert.equal(written.payloadBytes, 452)

    installMemoryStorage()
    const remote = extractRemoteCloudPayload(written.unsafeMetadata)
    applySyncedAccountCourses(accountId, remote.courses)

    const read = readAccountCourse(accountId, 'slope-of-a-line')
    assert.equal(read.title, 'Slope of a Line')
    assert.equal(read.visibility, 'private')
    assert.deepEqual(
      read.pieces.map(piece => piece.id),
      ['rise-over-run', 'positive-and-negative', 'flat-and-vertical'],
    )
    assert.deepEqual(
      read.pieces.map(piece => piece.screen),
      slopeOfALine.pieces.map(piece => piece.screen),
    )
    assert.equal(readAccountCourse('user_other', 'slope-of-a-line'), null)
  })

  it('a second client reads Curves in Motion from the account write', () => {
    connectCourse(accountId, curvesInMotion, { now: '2026-12-11T00:00:00.000Z' })
    const written = clerkBytesPushWouldWrite(loadAccountLibrary(accountId))
    const stored = written.unsafeMetadata.syntaxCloudV1.courses[0]
    const pieceIds = ['cm-1', 'cm-2', 'cm-3', 'cm-4', 'cm-5', 'cm-6', 'cm-7', 'cm-8']

    assert.equal(stored.id, 'sample-curves-and-motion')
    assert.equal(stored.title, 'Curves in Motion')
    assert.equal(stored.visibility, 'public')
    assert.deepEqual(stored.pieces.map(piece => piece.id), pieceIds)
    assert.equal(stored.pieces.every(piece => piece.screen === undefined), true)
    assert.equal(JSON.stringify(written.unsafeMetadata).includes('LessonGraph'), false)
    assert.equal(JSON.stringify(written.unsafeMetadata).includes('point 0'), false)
    assert.equal(written.payloadBytes, 303)

    installMemoryStorage()
    const remote = extractRemoteCloudPayload(written.unsafeMetadata)
    applySyncedAccountCourses(accountId, remote.courses)
    const read = readAccountCourse(accountId, 'sample-curves-and-motion')
    assert.equal(read.id, 'sample-curves-and-motion')
    assert.equal(read.title, 'Curves in Motion')
    assert.deepEqual(read.pieces.map(piece => piece.id), pieceIds)
    assert.equal(readAccountCourse('user_other', 'sample-curves-and-motion'), null)
  })

  it('opening the course reads the connected pieces', () => {
    const course = lessonSizedCourse()
    connectCourse(accountId, course, { now: '2026-12-11T00:00:00.000Z' })

    const opened = readAccountCourse(accountId, 'lesson-1')
    const again = readAccountCourse(accountId, 'lesson-1')
    assert.equal(again.pieces.length, 4)
    assert.equal(again.pieces[0].screen.split('\n').length, 406)
    assert.equal(again.pieces[0].screen, course.pieces[0].screen)
    assert.equal(again.pieces[3].screen, 'Work this one alone.')
    assert.deepEqual(again, opened)
    assert.deepEqual(again, loadAccountLibrary(accountId).find(item => item.id === 'lesson-1'))
    assert.equal(readAccountCourse('user_other', 'lesson-1'), null)
  })

  it('the study library includes the course for that account', () => {
    connectCourse(accountId, lesson, { now: '2026-12-11T00:00:00.000Z' })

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
  })
})
