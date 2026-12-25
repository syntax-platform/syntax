---
title: Releasing Syntax
description: How Beta and Stable are numbered, built, deployed and checked.
---

Syntax releases the way T3 Code does: every change becomes a numbered Beta by itself, and Stable is a Beta the owner chooses to promote. One workflow, `.github/workflows/release.yml`, does all of it, and `scripts/release.mjs` decides each number.

| | Beta | Stable |
|---|---|---|
| Made | By itself, from every merge to `main` | When the owner starts it |
| Number | `v0.1.1-beta.20261221.42`: the next Stable's number, the day, the run | `v0.1.1` |
| Commit | The merge | The commit the newest Beta shipped, so Stable only ships what Beta already ran |
| Website | `beta.syntax1.one` | `app.syntax1.one` and `syntax1.one` |
| Course server | Railway `beta` (`api-beta.syntax1.one`), which follows `main` | Railway `production` (`api.syntax1.one`), which follows the branch `stable` |
| On GitHub | A prerelease titled `Syntax Beta 0.1.1-beta.20261221.42 (commit)` | The Latest release, titled `Syntax v0.1.1` |

Both websites sign in to `api.syntax1.one`, so a person's account, courses, progress and AI connections are the same on Beta and Stable. The Railway `beta` server has a database of its own: it is where a new server and its database changes run first, before a Stable release puts them on `api.syntax1.one`.

Numbers started again from 0 on 2026-12-21. The first Stable is `v0.1.0`. After a Stable, the next Betas aim at one patch more (`0.1.1`). To aim higher, raise `version` in `package.json` in a pull request, or type a version when starting Stable. A new look, a new part of Syntax or a new database shape raises the middle number; fixes raise only the last.

Beta and Stable ship the same commit, so a design still being tried is a Lab with `rollout: 'beta'` in `src/site/core/labs.ts`: on by default in Beta and Dev, and off by default in Stable (learners on either channel can still toggle it in Settings -> Labs).

## Release Stable

1. Open the newest Beta at `beta.syntax1.one` and check it.
2. On GitHub, open **Actions, Release, Run workflow**, keep the branch `main`, choose `stable`, and leave the version empty (or type one, such as `0.2.0`).
3. The version needs its What's New first (below), or the run stops.
4. The run tests the site and the server, writes the release notes into the build (for both Beta and Stable), deploys the server, waits for it, deploys both websites, then publishes the release with those same notes. What's New includes each update in its own build, so returning learners see it right away. A Stable release whose notes could not be written still says that its version is out.

Starting Stable is the owner's decision. Agents never start it, push a `v` tag, or deploy production by hand without the owner's yes.

## Write what is new

What's New has one entry for each version, in `src/site/whatsNew/updates.json`, newest first: the version, a name of up to 6 words, one sentence, and 1 to 8 points of up to 20 words.

1. Add the entry for the next version (the number in the newest Beta, such as `v0.2.4`) with the change it is about, and add to it as more comes. Until that version is on Stable it is marked Beta by itself.
2. If the change can be seen, take its picture with Dev open: `npm run whats-new -- picture v0.2.4 /library`. Add `--phone` for a change on phones, `--press <selector>` to press something first, and `--at <address>` for a Dev on another port. Look at both: nothing private, nothing half loaded, and the change is what the eye goes to.
3. `npm run whats-new -- check v0.2.4` says what is missing. A Stable release runs the same check.
4. `npm run whats-new -- banner v0.2.4` takes its banner as it will look, on a phone and a computer, by day and by night, and says where the four pictures are.

A version nobody wrote about shows the lines of its release notes.

**The banner.** Every version has one without any work: a place in the pixel worlds behind Syntax, chosen by its number, with the whole version set large. The app, the pop-up and the website show the same one. An entry may choose any part of it:

```json
"big": true,
"banner": { "place": "sea-moon", "word": "Graphs", "mood": "rocks" }
```

- `place`: where in the pixel worlds. `sea-` with `moon`, `shore`, `clouds` or `storm`; `desert-` with `arch`, `planet`, `sun` or `ring`; `gold-`, `green-` or `ice-` with `crown`, `dawn`, `storm` or `stars`; `star-` with `light`, `edge` or `clouds`; `rings-` with `far`, `planet` or `dust`.
- `word`: one word of up to 9 letters, or the version, such as `0.3.0`.
- `mood`: `calm`, or `rocks` for asteroids before it.
- `"big": true` gives it a large banner, as a picture does. A new minor or major version (`v0.3.0`) is always big. A big version must choose its place and word.

**When a picture is required.** For every big version, and whenever the screens changed a lot since the last Stable: 100 new lines of styles and components in one part of `src/site`, or 150 in all. The check measures that from git, so it needs the tags (`git fetch --tags`). If there is truly nothing to see, the entry says why, in 5 words or more, and the release log shows it: `"noPicture": "Only how fast pages open changed."`

**Who sees it.** After an update, What's New opens once by itself on Home or in the Library, with everything since the version that person last saw, small ones too, in one pop-up. It waits until nothing else is open, and counts as seen after a second on screen. `/whats-new` has every version, a day at a time.

## Every release checks itself

- The site's tests and the server's tests pass on the release's commit first.
- Railway builds the server from GitHub and tells it its commit. The run waits until `/health` reports the release's commit (on Beta, that commit or a newer one from `main`). `curl https://api.syntax1.one/health` shows what is live; `"commit": null` means the server was uploaded by hand.
- The websites carry their commit in `<meta name="syntax-build">`. The run waits until each one serves the release's commit. **Settings, About** shows the release.
- A release is published only after its deploys succeed, so a published release is always live.
- A Beta run that is re-run late never deploys over a newer Beta.
- **Run workflow** with `preview` tests the whole workflow from any branch: it makes a draft release and deploys nothing. Delete the draft afterwards.

To stop the Beta that each merge makes, set the repository variable `PAUSE_BETA` to `true`. Betas started by hand still run.

## The MCP's own repository

[syntax-platform/syntax-mcp](https://github.com/syntax-platform/syntax-mcp) is where the MCP is written, tested and released. The course server runs two of its releases at once, kept in `server/mcp/`: Stable's and Beta's. Both answer at the same address, `/mcp`, and an AI app gets the one of the website it was connected from.

- **A new Beta MCP.** Make the release there (`v1.3.0-beta.1`), then here run `node scripts/mcp/take.mjs beta v1.3.0-beta.1` and open a pull request.
- **A new Stable MCP.** The same with a version without a dash: `node scripts/mcp/take.mjs stable v1.3.0`.
- **Going back.** Take the version before it.
- **Which ones run now.** `https://api.syntax1.one/mcp/versions` answers with both.

People get it when the server is deployed. Beta's website uses Stable's server, so a new Beta MCP reaches the people on Beta with the next Stable release of the server.

The rules a course is checked by and the card are made here. A merge that changes them sends them to `main` there (`.github/workflows/mcp.yml`), after the MCP passes its tests with them. That uses a deploy key that can write to that repository only. To replace or remove it: delete the key under **syntax-mcp, Settings, Deploy keys**, and the secret `SYNTAX_MCP_DEPLOY_KEY` under **syntax, Settings, Secrets and variables, Actions**.

## The `syntax` command

[syntax-platform/syntax-cli](https://github.com/syntax-platform/syntax-cli) is the MCP's tools for an AI with a terminal. It holds a release of the MCP and nothing of its own about courses. After an MCP release, run `npm run take -- <tag>` there, raise its version and push the tag.

## Is the MCP getting better?

`cd server && node bench/run.ts --name <name>` has a weak AI (Sonnet at low effort) make four courses through the real MCP, and a strong one mark them out of 100. Run it before and after a change to the skills, the tools' words or the craft check. `--fresh` uses four topics that nobody tunes for, and `--cli ~/syntax-cli` goes through the command. One run moves by about three marks on its own, so believe a difference larger than that, or run it twice. On 2026-12-24 the practice topics went from 61 to about 69, and the fresh ones from 69 to 73 once the AI was shown one whole lesson (`packages/course/src/example-lessons.ts`); more rules alone changed nothing. The same reader gives the first courses made with ChatGPT and Claude 30 and 41.

## Main is protected

Changes reach `main` only by pull request, and only once the one check called **CI** passes (`.github/workflows/ci.yml`). No review is required yet, because the owner works alone with agents. When Stable has users, turn on **Require approvals** in the `main` branch rule.

There are no Railway environments per pull request: each would be a server and a database to pay for, and pull requests already get a website preview (`.github/workflows/preview.yml`).

## How the server is deployed

Railway deploys `syntax-server` from GitHub by itself, so no Railway key is kept anywhere:

| Railway environment | Follows | Moved by |
|---|---|---|
| `beta` | `main` | Every merge |
| `production` | the branch `stable` | Only the Stable release, which pushes its commit to `stable` |

Never push to `stable` by hand: that is a production deploy. Railway's GitHub link belongs to the owner's Railway account, which must stay connected to GitHub. The Cloudflare secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) and the variables `SYNTAX_PROD_SERVER_URL`, `SYNTAX_BETA_SERVER_URL`, `SYNTAX_BETA_ORIGIN` and `VITE_CLERK_PUBLISHABLE_KEY` are repository-wide.

## Old releases

Releases made before the numbers started again are kept, titled `Old system: ...`, marked as prereleases and moved to tags under `old/` (for example `old/v0.2.0`). They are never Latest, never counted by `scripts/release.mjs`, and never shown in What's New.
