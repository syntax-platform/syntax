// Shared TanStack Query client and typed server-state hooks for Syntax's Postgres backend.
// Plan: plan/blueprints/server-query-layer.md.
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, type ReactNode } from 'react'
import { callAction, serverUrl } from '../server'
import { CLOUD_SYNC_APPLIED_EVENT } from '../sync/clerkSync'
import { clearProgressOnServer, syncProgressWithServer } from '../sync/serverProgressSync'

export interface ServerCommunityCourse {
  id: string
  name: string
  subject: string | null
  description: string | null
  colour: string | null
  picture: string | null
  lessons: number
  pages: number
  releaseNumber: number
  version: number
  publishedAt: number
  maker: { id: string; name: string; official: boolean } | null
}

export interface ServerCommunityCatalog {
  courses: ServerCommunityCourse[]
  subjects: string[]
  total: number
}

export interface CommunityCatalogParams {
  subject?: string
  q?: string
  limit?: number
  offset?: number
}

export const queryKeys = {
  community: (params?: CommunityCatalogParams) => ['community', params ?? {}] as const,
  serverCourses: () => ['server', 'courses'] as const,
  serverProgress: () => ['server', 'progress'] as const,
}

export function createSyntaxQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 0,
      },
    },
  })
}

export const syntaxQueryClient = createSyntaxQueryClient()

export function SyntaxQueryProvider({
  children,
  client = syntaxQueryClient,
}: {
  children: ReactNode
  client?: QueryClient
}) {
  useEffect(() => {
    const onSynced = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail
      if (detail && typeof detail === 'object' && 'progress' in detail && 'activity' in detail) {
        client.setQueryData(queryKeys.serverProgress(), detail)
      }
    }
    window.addEventListener(CLOUD_SYNC_APPLIED_EVENT, onSynced)
    return () => window.removeEventListener(CLOUD_SYNC_APPLIED_EVENT, onSynced)
  }, [client])

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

export async function fetchCommunityCatalog(
  params?: CommunityCatalogParams,
  signal?: AbortSignal,
): Promise<ServerCommunityCatalog> {
  const base = serverUrl()
  if (!base) return { courses: [], subjects: [], total: 0 }
  const query = new URLSearchParams()
  if (params?.subject) query.set('subject', params.subject)
  if (params?.q) query.set('q', params.q)
  if (params?.limit !== undefined) query.set('limit', String(params.limit))
  if (params?.offset !== undefined) query.set('offset', String(params.offset))
  const suffix = query.toString() ? `?${query.toString()}` : ''
  const res = await fetch(`${base}/api/community${suffix}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  })
  if (!res.ok) {
    throw new Error(`Could not load Community courses (HTTP ${res.status}).`)
  }
  return (await res.json()) as ServerCommunityCatalog
}

export function useCommunityCatalogQuery(params?: CommunityCatalogParams) {
  const base = serverUrl()
  return useQuery({
    queryKey: queryKeys.community(params),
    queryFn: ({ signal }) => fetchCommunityCatalog(params, signal),
    enabled: Boolean(base),
  })
}

export function useServerCoursesQuery(enabled = true) {
  const base = serverUrl()
  return useQuery({
    queryKey: queryKeys.serverCourses(),
    queryFn: async () => {
      const reply = await callAction('list_courses', {})
      if (!reply.ok) throw new Error(reply.say)
      return reply.value.courses
    },
    enabled: Boolean(base) && enabled,
  })
}

export function useServerProgressQuery(enabled = true) {
  const base = serverUrl()
  return useQuery({
    queryKey: queryKeys.serverProgress(),
    queryFn: async () => {
      const reply = await callAction('read_progress', {})
      if (!reply.ok) throw new Error(reply.say)
      return reply.value
    },
    enabled: Boolean(base) && enabled,
  })
}

export function useSyncProgressMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => syncProgressWithServer(),
    onSuccess: result => {
      if (result.synced) {
        void client.invalidateQueries({ queryKey: queryKeys.serverProgress() })
      }
    },
  })
}

export function useClearProgressMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => clearProgressOnServer(),
    onSuccess: cleared => {
      if (cleared) {
        void client.invalidateQueries({ queryKey: queryKeys.serverProgress() })
      }
    },
  })
}

export async function invalidateServerQueries(client: QueryClient = syntaxQueryClient): Promise<void> {
  await Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.serverCourses() }),
    client.invalidateQueries({ queryKey: queryKeys.serverProgress() }),
  ])
}
