---
name: cloudflare-pages
description: >
  Deploy and troubleshoot Syntax's Cloudflare Pages projects (syntax-web,
  syntax-app, syntax-beta, syntax-alpha) and DNS records for syntax1.one using Wrangler.
  Use when working on Cloudflare Pages deployments, custom domains, GitHub
  Actions deploy workflow (.github/workflows/release.yml), or
  DNS routing for syntax1.one.
license: Apache-2.0
---

# Cloudflare Pages in Syntax

Adapted from the official Cloudflare agent skill (`cloudflare/skills`: `wrangler`, Apache-2.0 License). Tailored to Syntax's Cloudflare Pages projects and `syntax1.one` domain setup. For anything not covered here, get Cloudflare's own skills from https://github.com/cloudflare/skills.

## Syntax Cloudflare Pages projects

| Pages project | Custom domain | Build output | Workflow |
|---|---|---|---|
| `syntax-web` | `https://syntax1.one` | `web-stage` (Astro website + changelog) | `.github/workflows/release.yml` |
| `syntax-app` | `https://app.syntax1.one` | `dist/app` (Beta until Stable opens, then Stable) | `.github/workflows/release.yml` |
| `syntax-beta` | `https://beta.syntax1.one` | `dist/app` (Beta) | `.github/workflows/release.yml` |
| `syntax-alpha` | `https://syntax-alpha.pages.dev` | `dist/app` (Alpha) | `.github/workflows/release.yml` |

DNS for `syntax1.one` also routes Railway API custom domains (`api.syntax1.one` and `api-beta.syntax1.one`) via DNS-only `CNAME` records and `_railway-verify` `TXT` records.

## Deploy commands (Wrangler)

In CI, Cloudflare Pages deploys run through `cloudflare/wrangler-action` with:

```bash
# Website (syntax1.one)
npx wrangler pages deploy web-stage --project-name=syntax-web --branch=main

# Stable app (app.syntax1.one)
npx wrangler pages deploy dist/app --project-name=syntax-app --branch=main

# Beta app (beta.syntax1.one)
npx wrangler pages deploy dist/app --project-name=syntax-beta --branch=main
```

Always check local or CI `wrangler --help` and `wrangler pages deploy --help` if a flag changes.

## Addressing and build rules

1. **One address setting.** `ADDRESS` in `address.ts` controls the website, docs, and app URLs (see `docs/running/addresses.md`). Override for a one-off build with `SYNTAX_ADDRESS=https://syntax1.one/ npm run build`.
2. **Never break saved progress.** A browser keeps saved data apart for every host, so moving the app to another host would leave signed-out learners' progress behind. See `docs/running/addresses.md` before changing the live domain.
3. **Never deploy by hand.** Every deploy is a release (`docs/running/releases.md`). Do not run `wrangler pages deploy`, start a `channel=stable` release without the owner's yes, or push `v*` tags.
4. **Verify after deploy.** Check `<meta name="syntax-build">` on the deployed page to confirm the expected commit SHA is live, and confirm `SYNTAX_ORIGINS` on Railway includes the deployed origin.
