import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import {
  CLOUD_PAYLOAD_HARD_LIMIT,
  collectLocalCloudSnapshot,
  connectCourse,
  extractRemoteCloudPayload,
  loadAccountLibrary,
  mergeCloudIntoLocal,
  readAccountCourse,
} from '../core/sync/clerkSync'
import { LibraryPage } from '../library/LibraryPage'
import { libraryCoursesForAccount } from '../library/libraryData'

const OWNER = 'local-maker'
const OTHER = 'local-other'

const CURVES = {
  id: 'sample-curves-and-motion',
  title: 'Curves in Motion',
  visibility: 'public' as const,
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

function signIn(uid: string): void {
  syncClerkUser({ uid, displayName: uid, provider: 'clerk' })
}

function renderLibrary() {
  const loc = memoryLocation({ path: '/library', record: true })
  return render(
    <Router hook={loc.hook}>
      <LibraryPage
        searchValue=""
        onSearchChange={() => {}}
        onNavigate={() => {}}
        onSearchAllOfSyntax={() => {}}
      />
    </Router>,
  )
}

beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
  localStorage.clear()
  sessionStorage.clear()
  resetAccountStoreForTest()
})

afterEach(() => {
  cleanup()
  resetAccountStoreForTest()
})

describe('account course record on the study app', () => {
  it('writes Curves in Motion and a second empty client reads the same identity', () => {
    signIn(OWNER)
    const written = connectCourse(OWNER, CURVES)
    expect(written.id).toBe('sample-curves-and-motion')
    expect(written.title).toBe('Curves in Motion')
    expect(written.visibility).toBe('public')
    expect(written.pieces.map(piece => piece.id)).toEqual([
      'cm-1',
      'cm-2',
      'cm-3',
      'cm-4',
      'cm-5',
      'cm-6',
      'cm-7',
      'cm-8',
    ])

    const snapshot = collectLocalCloudSnapshot()
    const bytes = JSON.stringify(snapshot).length
    expect(bytes).toBeLessThanOrEqual(CLOUD_PAYLOAD_HARD_LIMIT)
    expect(JSON.stringify(snapshot)).not.toContain('LessonGraph')
    expect(snapshot.courses?.[0]?.pieces.every(piece => piece.screen === undefined)).toBe(true)

    localStorage.clear()
    resetAccountStoreForTest()
    signIn(OWNER)
    const remote = extractRemoteCloudPayload({ syntaxCloudV1: snapshot })
    expect(remote?.courses?.[0]?.id).toBe('sample-curves-and-motion')
    mergeCloudIntoLocal(remote!)

    const read = readAccountCourse(OWNER, 'sample-curves-and-motion')
    expect(read?.title).toBe('Curves in Motion')
    expect(read?.visibility).toBe('public')
    expect(read?.pieces.map(piece => piece.id)).toEqual(CURVES.pieces.map(piece => piece.id))
    expect(libraryCoursesForAccount(OWNER).map(course => course.name)).toEqual(['Curves in Motion'])
    expect(libraryCoursesForAccount(OTHER)).toEqual([])
    expect(loadAccountLibrary(OTHER)).toEqual([])
  })

  it('shows Curves in Motion in the library for the owning account and not for a different account', () => {
    signIn(OWNER)
    connectCourse(OWNER, CURVES)
    const snapshot = collectLocalCloudSnapshot()

    localStorage.clear()
    resetAccountStoreForTest()
    signIn(OWNER)
    mergeCloudIntoLocal(extractRemoteCloudPayload({ syntaxCloudV1: snapshot })!)

    renderLibrary()
    expect(screen.getByText('Curves in Motion')).toBeTruthy()
    cleanup()

    resetAccountStoreForTest()
    signIn(OTHER)
    renderLibrary()
    expect(screen.queryByText('Curves in Motion')).toBeNull()
  })

  it('refuses an empty course and leaves a 38,869-byte lesson off the account write', () => {
    signIn(OWNER)
    expect(() =>
      connectCourse(OWNER, { id: 'empty', title: 'Empty', pieces: [] }),
    ).toThrow(/filled piece/)

    connectCourse(OWNER, CURVES)
    connectCourse(OWNER, {
      id: 'oversized-lesson',
      title: 'Oversized lesson',
      pieces: [{ id: 'big', screen: 'x'.repeat(38_869) }],
    })
    const snapshot = collectLocalCloudSnapshot()
    const written = JSON.stringify(snapshot)
    expect(written.length).toBeLessThanOrEqual(CLOUD_PAYLOAD_HARD_LIMIT)
    expect(written).not.toContain('x'.repeat(100))
    expect(snapshot.courses).toBeUndefined()
  })
})
