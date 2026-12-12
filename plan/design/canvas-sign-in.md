# Canvas signs in with Syntax's Clerk

The owner (2026-12-11, part C): Canvas "actually does use the same clerk thing", one account across Syntax and Canvas, the sign-in window Syntax designed. Then, on a first draft that had Syntax hand a token to Canvas while Canvas kept its own sign-in form: "no we use clerk on both". N59 records it; N56 item 3 said one Clerk application signs in both.

## The shape

Canvas runs Clerk itself, with Syntax's Clerk application, Syntax's appearance and Syntax's Sign In window. Clerk says who the person is. Canvas's server still keeps its own session record (Better Auth), which every other Canvas feature reads (MCP OAuth, admin, sharing), so the page joins the two:

```
Canvas page (ClerkProvider)                      Canvas server
  Clerk signed in, no Canvas session
    getToken()  ------------------------------->  POST /api/clerk/session {token, name}
                                                   verify token (JWKS from the issuer)
                                                   find or make the user by Clerk `sub`
                <-- Set-Cookie (partitioned) ---   open a Better Auth session
    session refetched; Canvas opens
  Clerk signed out, a Canvas session left  -->    Better Auth sign-out
  Canvas "Log Out"  -------------------------->   Better Auth sign-out, then Clerk sign-out
```

Inside Syntax's Canvas layer the person is usually already signed in to the same Clerk application, so Canvas opens without showing a form.

## Decisions

1. **Clerk on the page, Better Auth underneath.** `src/lib/clerkSignIn.tsx` wraps Canvas in `ClerkProvider` when `VITE_CLERK_PUBLISHABLE_KEY` is set. The signed-out screen and the phone guest sheet show `src/syntax/SyntaxSignIn.tsx`: Syntax's window (2px frame, Sign In / Sign Up capsule, Clerk's form mounted flat, two columns on wide screens) with one fade instead of the CRT opening (the owner asked for fewer animations in Canvas).
2. **Only public keys.** The server reads the Clerk issuer from the same publishable key (`CLERK_PUBLISHABLE_KEY`, public by design) and fetches `<issuer>/.well-known/jwks.json`. No Clerk secret is on Canvas. Checked: RS256 signature, `iss`, `exp` (5 s leeway), `sid` present and not pending, and `azp` must be Canvas's own address or a trusted origin.
3. **Identity is the token's `sub`, never an email.** The person is found by an account row `providerId = 'clerk'`, `accountId = sub`. An email the page sends is not proven by the token, so it never links to an existing Canvas account: that would let anyone take over a Canvas account by naming its email. A new person gets the placeholder email `clerk-<sub>@users.syntax.invalid` and the name Clerk has.
4. **The cookie is partitioned** (`SameSite=None; Secure; Partitioned`), as Canvas's editor embed already does, so it works inside Syntax's cross-site layer in browsers that block third-party cookies.
5. **Kept in step.** The page remembers which Clerk person its Canvas session was opened for; a different Clerk person opens a new one, a Clerk sign-out closes it, Canvas's Log Out signs out of both.
6. **Every failure says what to do.** Not set up: the route answers 503 and Canvas keeps its own form (a self-hosted Canvas still works). A refused token: 401 with a plain reason, shown in the window as "Signed in, but Canvas could not open" with Try Again. Clerk's form not appearing in 12 s: "Sign-in is not loading" with Try Again. Each is logged with a `[clerk-sign-in]` or `[clerk-session]` tag.

## Refused

- Syntax handing a token to Canvas over the bridge while Canvas keeps its own form (the first draft): the owner refused it; two sign-in screens for one account.
- Replacing Better Auth inside Canvas: every Canvas feature reads its session; weeks of change for the same result.
- Linking by email: the takeover above.
- A Clerk secret on Canvas's server: not needed to check a token, and one more secret to leak.

## Checks

- Server (`tests/clerkToken.test.ts` in syntax-canvas): the issuer comes from a publishable key; a token signed by a local test key pair is accepted; expired, wrong issuer, missing or foreign `azp`, no `sid` and pending sessions are each refused.
- Local: the route answers 401 with a plain reason for a malformed token and for none.
- Screens: the signed-out screen in light and dark, desk and phone, Sign In and Sign Up (syntax-canvas #14).
- Live: a Clerk test user signs in on Syntax, Make Your Own Course, Canvas opens already signed in. Owed until a Clerk test user is agreed: no real account is signed in by an agent.
