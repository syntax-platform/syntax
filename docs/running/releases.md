---
title: Releasing Syntax
description: How Alpha, Beta and Stable are numbered, built, deployed, checked and taken back.
---

Every change goes to **Alpha** in minutes. Once a day, an Alpha that a robot could really use becomes the new **Beta**, which is the Syntax everybody has. **Stable** is closed until 1.0. One workflow, `.github/workflows/release.yml`, does all of it, and `scripts/release.mjs` decides each number.

| | Alpha | Beta | Stable |
|---|---|---|---|
| For | Seeing a change minutes after its merge. It will break | Everybody, until 1.0 | Everybody, from 1.0 on |
| Made | By itself, from every merge to `main` | By itself once a day, or by hand | By hand, only while it is open |
| Number | `v1.0.0-alpha.20261226.42`: the next Stable's number, the day, the run | `v1.0.0-beta.4` | `v1.0.0` |
| Ships | The merge | The commit of the newest Alpha that was published | The commit of the newest Beta |
| Website | `syntax-alpha.pages.dev` | `beta.syntax1.one`, and while Stable is closed also `app.syntax1.one` and `syntax1.one` | `app.syntax1.one` and `syntax1.one` |
| Course server | Railway `beta` (`api-beta.syntax1.one`), which follows `main` | Railway `production` (`api.syntax1.one`), which follows the branch `stable` | The same as Beta |

Alpha has a server, a database and courses of its own, so nothing that breaks there can reach real work. Beta and Stable share one server, so an account, its courses, progress and AI connections are the same on both. People open Alpha with the small button in **Settings, About**, after a warning, and the site they are on first copies their courses, Library and progress there (`src/site/core/sync/copyToAlpha.ts`). The copy goes one way: Alpha can never read or write the real ones. It is never remembered as the place Syntax opens.

A design that is still being tried is a Lab with a `rollout` stage in `src/site/core/choices.ts`.

## From a merge to everybody

1. **A merge to `main` is an Alpha.** It goes live at once and its tests run beside that. It is published only when the tests pass and the robot (`scripts/play.mjs`) has played it.
2. **The robot** opens the live Alpha in the engines of Chrome, Safari and Firefox, at the size of a computer and a phone. It signs in, answers a page wrong and then right, sees the server save it, reloads, and finds its place kept.
3. **Early each morning the newest published Alpha becomes Beta.** With no published Alpha since the last Beta there is no new one, and Beta stays as it is.
4. **If Beta does not open after a release, it goes back by itself.** The robot has no account on Beta, because people's real work is there: it sees that the front door opens.

**Push a Beta now:** Actions, Release, Run workflow, `beta`. It ships the newest published Alpha.

**Everywhere at once:** the same with `everywhere` ticked, straight after a merge. The newest commit on `main` goes to Beta at the same time as to Alpha, so everybody has it in about four minutes instead of nine. Its tests run beside it, and if they or the robot fail, Beta goes back by itself; until then people have the bad one. A change to the database is refused, because it must run on Alpha first.

**Pause:** the repository variables `PAUSE_ALPHA` and `PAUSE_BETA`, set to `true`, stop the ones that come by themselves.

## Go back one release

Actions, **Go Back**, Run workflow. Leave the box empty for the release before the newest, or type one, such as `v1.0.0-beta.4`. It puts back the very files that release was made of and the server's code of then, and marks the bad release "(Taken Back)". After that no Beta comes by itself: push the next one once you know it is mended.

The database never goes back, so it must always suit the release before too: **a change to the database only adds**. What nobody uses any more is removed in a later release, in a migration that says `-- unused since v1.0.0-beta.4:` above the line. `server/test/migrations-add.test.ts` refuses anything else.

## Open Stable

Stable is closed until the owner opens it, at 1.0. Then set the repository variable `STABLE_OPEN` to `true`: `app.syntax1.one` and `syntax1.one` stop following Beta, and a release with the channel `stable` promotes the newest Beta to them, about once a week and once people have used that Beta for three days. An urgent fix may go sooner.

Releasing Stable is the owner's decision. Agents never open it, start it, push a `v` tag, or deploy production by hand without the owner's yes.

## Write what is new

Each version has one entry, in `src/site/whatsNew/updates.json`, newest first. It is the only place the words are written: the pop-up and `/whats-new` in the app, the website's changelog, and the release on GitHub all say the same. The skill [write-an-update](../../.claude/skills/write-an-update/SKILL.md) says how to choose, name and write it.

1. Add the entry for the next version with the change it is about, and add to it as more comes. Until that version is on Stable, Stable marks it as Beta by itself.
2. If the change can be seen, you can add a picture of the app, with Dev open: `npm run whats-new -- picture v0.2.4 /library`. Add `--phone` for a change on phones, `--press <selector>` to press something first, and `--at <address>` for a Dev on another port. Look at both: nothing private, nothing half loaded, and the change is what the eye goes to.
3. `npm run whats-new -- check v0.2.4` says what is missing. A Stable release is refused without it. A Beta goes out all the same, and its run says plainly, as a warning and in its summary, that nobody wrote what is new.
4. `npm run whats-new -- banner v0.2.4` takes it as it will look on the page, on a phone and a computer, by day and by night, and says where the four pictures are.

A version nobody wrote about is told by its commits: `scripts/generate-release-notes.mjs` picks them for GitHub and `scripts/sync-whats-new.mjs` brings them into the app. It never reads as well.

**Who made it.** `by` has their names on GitHub. The app opens their profile, and on GitHub the @ is a link that also tells them. So `generate-release-notes.mjs` leaves an @ only on the people whose pull requests are in the release, and puts any other, such as `@types/node`, in backticks.

**The banner.** Every version has one without any work: a place in the pixel worlds behind Syntax, chosen by its number, with the version set large (`v0.2.4`, or `v1.0.0 Beta 9`). What stands in front of the word, such as a planet, may cover the foot of a letter and never a whole one. The app, the pop-up and the website show the same one. In the app the newest six are banners of one height with the version on them, and older ones a small sign of the same place, so a chosen word and a large banner only show on the website. An entry may choose any part of it:

```json
"big": true,
"banner": { "place": "sea-moon", "word": "Graphs", "mood": "rocks" }
```

- `place`: where in the pixel worlds. `sea-` with `moon`, `shore`, `clouds` or `storm`; `desert-` with `arch`, `planet`, `sun` or `ring`; `gold-`, `green-` or `ice-` with `crown`, `dawn`, `storm` or `stars`; `star-` with `light`, `edge` or `clouds`; `rings-` with `far`, `planet` or `dust`.
- `word`: one word of up to 9 letters, or the version, such as `v0.3.0`.
- `mood`: `calm`, or `rocks` for asteroids before it.
- `"big": true` gives it a large banner, as a picture does. A new minor or major version (`v0.3.0`) is always big, and the Betas that lead to it are not. A big version must choose its place and word.

**When a picture is required.** For every big version, and whenever the screens changed a lot since the last Stable: 100 new lines of styles and components in one part of `src/site`, or 150 in all. The check measures that from git, so it needs the tags (`git fetch --tags`). If there is truly nothing to see, the entry says why, in 5 words or more, and the release log shows it: `"noPicture": "Only how fast pages open changed."`

**Who sees it.** After an update, What's New opens once by itself on Home or in the Library, with everything since the version that person last saw, small ones too, in one pop-up. It waits until nothing else is open, and counts as seen after a second on screen. `/whats-new` opens in the place of the newest version and has every other one under it, a day at a time.

## Every release checks itself

- The site's tests and the server's tests pass on the release's commit before it is published. A usual Beta ships a commit that already passed them.
- Railway builds the server from GitHub and tells it its commit. The run waits until `/health` reports the release's commit (on Alpha, that commit or a newer one from `main`). `curl https://api.syntax1.one/health` shows what is live; `"commit": null` means the server was uploaded by hand.
- The websites carry their commit in `<meta name="syntax-build">`. The run waits until each one serves the release's commit. **Settings, About** shows the release.
- A release is published only after its deploys succeed, so a published release is always live.
- A run that is started again late never deploys over a newer release of its channel.
- **Run workflow** with `preview` tests the whole workflow from any branch: it makes a draft release and deploys nothing. Delete the draft afterwards.

## The MCP

The MCP is written in `packages/mcp`, beside the course rules, and the course server runs it at `/mcp`. It goes live with the server: a merge reaches Alpha's server at once and Beta's with the next Beta. Everybody has the same one.

A merge also copies the MCP, with its rules and card, to [syntax-platform/syntax-mcp](https://github.com/syntax-platform/syntax-mcp), where it stands and runs by itself (`.github/workflows/mcp.yml`). Nothing is changed there by hand: what only the copy has, the note at its top, its test and its issue page, is in `scripts/mcp/copy`. The copy uses a deploy key that can write to that repository only, in the secret `SYNTAX_MCP_DEPLOY_KEY`. To replace it, make a new key pair, put the public half in that repository's deploy keys with write access, and the private half in the secret.

[syntax-platform/syntax-cli](https://github.com/syntax-platform/syntax-cli) is the MCP's tools for an AI with a terminal. It holds a packed MCP and nothing of its own about courses. To give it the newest, run `npm install && npm run release` in syntax-mcp, then `npm run take -- <syntax-mcp>/release/syntax-mcp.tgz` in syntax-cli, raise its version and push the tag.

## Is the MCP getting better?

`npm run test:courses -- --name before` sends the same six requests to a small AI (Haiku) through the real MCP, and one about a subject that is not open, which is only checked for being turned away once, then has one AI answer every question without the key and another mark each course blind against the nine rules of good lessons. Each request is made twice, so the report says how far the marks move by luck; `--runs 4` tells a rise of about 6 marks from it. After a change, `npm run test:courses -- --name after --against server/bench/out/before` says beside each number whether the difference is more than luck. The report is `report.md` in the test's folder, with the courses, which `npm run dev:course` opens in Dev. It needs `claude` signed in on this computer, and takes about twelve courses' worth of use, or twenty-four with four runs. The marks come from the same family of AI that writes the courses, so they show whether a change helped and nothing more: never compare them with courses people made. `--again <folder>` marks an earlier test's courses again, after the marking words change. At a usage limit the test stops, and the same command with `--go-on` makes only the courses it had not reached.

## Main is protected

Changes reach `main` only by pull request, and only once the one check called **CI** passes (`.github/workflows/ci.yml`). No review is required yet, because the owner works alone with agents. When Stable has users, turn on **Require approvals** in the `main` branch rule.

There are no Railway environments per pull request: each would be a server and a database to pay for, and pull requests already get a website preview (`.github/workflows/preview.yml`).

## How the server is deployed

Railway deploys `syntax-server` from GitHub by itself, so no Railway key is kept anywhere:

| Railway environment | Follows | Moved by |
|---|---|---|
| `beta`, which is Alpha's server | `main` | Every merge |
| `production` | the branch `stable` | Only a Beta or Stable release and Go Back, which move `stable` |

The branch is called `stable` whichever release is on it: it is what everybody runs. Never push to it by hand: that is a production deploy. Railway's GitHub link belongs to the owner's Railway account, which must stay connected to GitHub. The Cloudflare secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) and the variables `SYNTAX_PROD_SERVER_URL`, `SYNTAX_ALPHA_SERVER_URL`, `PLAY_ACCOUNT` (the robot's account on Alpha) and `VITE_CLERK_PUBLISHABLE_KEY` are repository-wide.

## Old releases

Releases made before the numbers started again are kept, titled `Old system: ...`, marked as prereleases and moved to tags under `old/` (for example `old/v0.2.0`). They are never Latest, never counted by `scripts/release.mjs`, and never shown in What's New.
