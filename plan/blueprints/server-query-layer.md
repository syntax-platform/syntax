# Server Query Layer (TanStack Query)

Blueprint for adopting `@tanstack/react-query` as the single client-side server-state cache and fetching layer across Syntax (`src/site/core/query/`).

## What this part is for, and not for

- **For:** Providing one shared `QueryClient` (`SyntaxQueryProvider`), typed query keys (`queryKeys`), and reusable hooks for Postgres-backed server endpoints (`GET /api/community`, `list_courses`, `read_progress`, `sync_progress`), replacing ad-hoc `useEffect` fetch logic with proper caching, request deduplication, abort support, and invalidation.
- **Not for:** Replacing synchronous local-device fallback stores (`courseStateStore.ts`) when a user is signed out or offline.

## Files and exports

1. `src/site/core/query/queryClient.tsx`
   - `createSyntaxQueryClient()`: returns a configured `QueryClient` (`staleTime: 30_000`, `retry: 1`, `refetchOnWindowFocus: false`).
   - `syntaxQueryClient`: shared app instance.
   - `SyntaxQueryProvider`: mounts `QueryClientProvider` at the root of `SiteApp` (accepts optional `client` for isolated tests).
   - `queryKeys`: canonical keys for `community`, `serverCourses`, and `serverProgress`.
   - `fetchCommunityCatalog(params, signal)`: typed reader for `GET /api/community`.
   - `useCommunityCatalogQuery(params)`: caches the Postgres Community catalog whenever `serverUrl()` is configured.
   - `useServerCoursesQuery(enabled)`: caches the signed-in user's courses via `callAction('list_courses', {})`.
   - `useServerProgressQuery(enabled)`: caches server-side learner progress via `callAction('read_progress', {})`.
   - `useSyncProgressMutation()`: runs `syncProgressWithServer()` and invalidates `queryKeys.serverProgress()`.
   - `invalidateServerQueries(client)`: invalidates server courses and progress caches after mutations or sign-out.
2. `src/site/SiteApp.tsx`
   - Wraps the app in `<SyntaxQueryProvider>` so every screen (and every test rendering `SiteApp`) shares the query cache.
3. `src/site/core/query/queryClient.test.tsx`
   - Proves query caching, request deduplication, `GET /api/community` loading, `useSyncProgressMutation`, and clean no-op when `serverUrl()` is unset.

## Two alternatives considered

1. **Keep hand-rolled `useEffect` + custom window events per screen:** Duplicates loading/error/abort/deduplication state in every screen and leaks stale responses across tab switches.
2. **Add a custom Redux/Zustand store for server data:** Still forces us to hand-write cache invalidation, deduplication, and background refetching that TanStack Query already solves cleanly.
