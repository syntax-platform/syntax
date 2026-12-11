# Canvas signs in with Syntax's Clerk

The owner (2026-12-11, part C): Canvas "actually does use the same clerk thing", one account across Syntax and Canvas, no second sign-in. N56 item 3: one Clerk application signs in both.

## The shape

Syntax is already signed in when it opens Canvas. It hands Canvas a short-lived Clerk session token over the bridge; Canvas's server checks the token against Clerk's public keys and opens its own session for that person. Canvas keeps Better Auth for everything after that (its sessions, its MCP OAuth, its admin), so nothing else in Canvas changes.

```
Syntax (signed in)                Canvas page                    Canvas server
  canvas.ready  <-------------------
  syntax.hello + intent  --------->
  auth.session {token, name} ----->  POST /api/syntax/session ---> verify token (JWKS)
                                                                    find or make the user
                                     <-- Set-Cookie (partitioned) -- open a session
                                     session refetched, intent acted on
  auth.signed-out  -------------->   Canvas's own sign-in form stays (signed out in Syntax)
  <--------------- auth.request      (token expired or refused once: ask again, at most twice)
```

## Decisions

1. **Only public keys.** The server reads the Clerk issuer from Syntax's publishable key (`SYNTAX_CLERK_PUBLISHABLE_KEY`, public by design) and fetches `<issuer>/.well-known/jwks.json`. No Clerk secret is on Canvas. Checked: RS256 signature, `iss`, `exp`/`nbf` (5 s leeway), and `azp` against `SYNTAX_ORIGINS` when the token has one.
2. **Identity is the token's `sub`, never an email.** The person is found by an account row `providerId = 'syntax'`, `accountId = sub`. The email Syntax could send is not proven by the token, so it never links to an existing Canvas account: that would let anyone with a Syntax account take over a Canvas account by naming its email. A new person gets the placeholder email `syntax-<sub>@users.syntax.invalid` and the name Syntax sent.
3. **The cookie is partitioned** (`SameSite=None; Secure; Partitioned`), as Canvas's editor embed already does (`server/editorConnect.ts`), so it works inside Syntax's cross-site layer in browsers that block third-party cookies.
4. **Not set up is a plain state.** Without `SYNTAX_CLERK_PUBLISHABLE_KEY` the route answers 503 with "Syntax sign-in is not set up on this Canvas", logs it once, and Canvas shows its own form, as today.
5. **Syntax sends the token only to Canvas's own origin**, only after `canvas.ready`, and only when signed in. It never sends it to a page it did not open.

## Refused

- Replacing Better Auth with Clerk inside Canvas: every Canvas feature reads Better Auth's session (MCP OAuth, admin, sharing); weeks of change for the same result.
- Linking by email: the takeover above.
- A Clerk secret on Canvas's server: not needed for checking a token, and one more secret to leak.

## Checks

- Server: a token signed by a local test key pair is accepted, and one with a wrong issuer, an expired one, a wrong `azp` and a bad signature are each refused with a plain reason. The same `sub` twice gives the same user; a new `sub` gets a new user with the placeholder email.
- Syntax: the layer sends `auth.session` after `canvas.ready` when signed in and `auth.signed-out` when not, to Canvas's origin only, and answers `auth.request`.
- Live: Syntax signed in with a Clerk test user, Make Your Own Course, Canvas opens already signed in. Owed until a Clerk test user is agreed: no real account is signed in by an agent.
