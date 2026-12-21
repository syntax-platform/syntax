import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  SyntaxQueryProvider,
  createSyntaxQueryClient,
  useCommunityCatalogQuery,
  useSyncProgressMutation,
} from './queryClient'
import { setSessionTokenGetter } from '../auth/sessionToken'

describe('server query layer (TanStack Query)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://courses.test')
    setSessionTokenGetter(async () => 'tok_query')
  })

  afterEach(() => {
    setSessionTokenGetter(null)
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  function makeWrapper() {
    const client = createSyntaxQueryClient()
    return ({ children }: { children: ReactNode }) => (
      <SyntaxQueryProvider client={client}>{children}</SyntaxQueryProvider>
    )
  }

  it('fetches and caches GET /api/community via TanStack Query', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          courses: [
            {
              id: 'waves-101',
              name: 'Waves in Motion',
              subject: 'Science',
              description: 'Learn waves.',
              colour: null,
              picture: null,
              lessons: 2,
              pages: 6,
              releaseNumber: 1,
              version: 3,
              publishedAt: 1_700_000_000_000,
              maker: { id: 'm1', name: 'Ada', official: true },
            },
          ],
          subjects: ['Science'],
          total: 1,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const wrapper = makeWrapper()
    const first = renderHook(() => useCommunityCatalogQuery({ subject: 'Science' }), { wrapper })
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true))
    expect(first.result.current.data?.total).toBe(1)
    expect(first.result.current.data?.courses[0]?.name).toBe('Waves in Motion')

    // Second subscriber reads from cache within staleTime without a duplicate HTTP request.
    const second = renderHook(() => useCommunityCatalogQuery({ subject: 'Science' }), { wrapper })
    expect(second.result.current.data?.total).toBe(1)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('stays idle when no server URL is configured', async () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', '')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const { result } = renderHook(() => useCommunityCatalogQuery(), { wrapper: makeWrapper() })
    expect(result.current.fetchStatus).toBe('idle')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('runs syncProgressWithServer via useSyncProgressMutation', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          progress: {},
          activity: [],
          library: [],
          preferences: {},
          firstLessonDay: null,
          updatedAt: 1_700_000_000_000,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const { result } = renderHook(() => useSyncProgressMutation(), { wrapper: makeWrapper() })
    const res = await result.current.mutateAsync()
    expect(res.synced).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
