---
name: clerk
description: >
  Work with Clerk authentication and JWT verification in Syntax. Covers
  @clerk/react patterns in the Vite SPA (src/site/core/auth/clerkAuth.tsx,
  src/site/core/sync/accountSync.ts), custom sign-in flows, and networkless JWT
  verification with CLERK_JWT_KEY in the Node course server (server/src/auth.ts).
  Use when touching sign-in, session tokens, auth hooks, Clerk domains, or
  server-side token verification.
license: MIT
---

# Clerk in Syntax

Adapted from the official Clerk agent skills (`clerk/skills`: `clerk-react-patterns` and `clerk-backend-api`, MIT License). Tailored to Syntax's Vite + React SPA and Node course server. For anything not covered here, get Clerk's own skills from https://github.com/clerk/skills.

## Where Clerk lives in Syntax

| Area | File | Role |
|---|---|---|
| React auth provider and hooks | `src/site/core/auth/clerkAuth.tsx` | Wraps `@clerk/react` (`ClerkProvider`, `useUser`, `useAuth`, `SignIn`, `SignUp`) and bridges Clerk users into Syntax's account state |
| Account progress sync | `src/site/core/sync/accountSync.ts` | Keeps this device and the course server the same while a Clerk user is signed in. Clerk itself keeps no progress; `clerkCopy.ts` moves what it once held, once |
| Account state | `src/site/account/accountState.ts` | Holds the active learner account (`provider: 'clerk'` vs local/dev) |
| Server JWT verification | `server/src/auth.ts`, `server/src/main.ts` | Verifies Clerk session JWTs using `CLERK_JWT_KEY` (PEM public key, networkless) or `CLERK_SECRET_KEY` |
| Auth tests | `src/site/__tests__/clerk-auth.test.tsx`, `src/site/__tests__/signin.test.tsx` | Hoisted `@clerk/react` mocks for signed-out, signed-in, and sync failure states |

## React SPA patterns (`@clerk/react`)

1. **Always guard with `isLoaded`.** Never read `user` or assume signed-out state before `isLoaded` is true from `useAuth()` or `useUser()`.
2. **Use `getToken()` for server calls.** When calling `server/` endpoints that require auth, fetch a fresh session token via `useAuth().getToken()` and pass it as `Authorization: Bearer <token>`.
3. **Respect local Dev isolation.** Local `npm run dev` runs with Dev's own account and saved data apart from real Clerk accounts. Never require live Clerk keys for local dev or unit tests.
4. **Domain and redirect alignment.** When adding or changing a Syntax host (`syntax1.one`, `app.syntax1.one`, `beta.syntax1.one`, `syntax-alpha.pages.dev`), add the allowed origin and redirect URLs in the Clerk Dashboard so sign-in returns cleanly to the app.

## Server-side JWT verification (`server/src/auth.ts`)

1. **Prefer networkless verification with `CLERK_JWT_KEY`.** Store the Clerk instance JWKS public key in PEM format in `CLERK_JWT_KEY` on Railway (`production` and `beta` environments). `server/src/main.ts` normalizes escaped newlines (`\n`) automatically.
2. **Handle key rotation.** Clerk may rotate signing keys; `server/src/auth.ts` supports multiple public keys in `CLERK_JWT_KEY`.
3. **Never fail open.** If neither `CLERK_JWT_KEY` nor `CLERK_SECRET_KEY` is set, the server logs `boot.no_clerk_key` and refuses signed-in calls.
4. **Admin checks.** Official maker checks are gated by `SYNTAX_ADMIN_USER_IDS` (comma-separated Clerk user IDs).

## Verification checklist

- Run `npm run test:changed` (or `npx vitest run src/site/__tests__/clerk-auth.test.tsx src/site/__tests__/signin.test.tsx`).
- Run `npx tsc -b` to verify both client and server types.
- For domain or redirect changes, confirm `SYNTAX_SITE_URL` and `SYNTAX_ORIGINS` on Railway match the Clerk Dashboard origins.
