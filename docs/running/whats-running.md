---
title: What's Running
description: See every part of Syntax that is on, and change it safely.
---

Everything that can be on or off is in one list, [parts.mjs](../../scripts/running/parts.mjs). What is on now is never written down: the services are asked each time.

## See It

```bash
npm run running
```

It shows each part, its state, its address, what it cost in the last 24 hours, and when the credit at Railway ends. On a phone: GitHub, Actions, **What's Running**, Run workflow, `show`.

## Change It

```bash
npm run running -- app beta          # one part: says what would change
npm run running -- to quiet          # all of it: says what would change
npm run running -- to quiet --go     # does it
```

On a phone, the same workflow with **Do it** ticked. It changes one part at a time, from the ground up, and looks at each and at its neighbours before the next. If one fails, what it changed is put back, and it says so in one sentence. The same again changes nothing. Each change prints the command that undoes it, and a terminal also writes that to `~/.syntax/running.log`.

| State | What it is |
|---|---|
| `beta` | What we want now: Beta for everybody, and everything else sleeps when unused, leads to Beta, or is off |
| `quiet` | The same for the least money: no voice, and no new Betas by themselves |
| `stable` | 1.0. It is refused until the owner opens Stable with the repository variable `STABLE_OPEN` |

It never deletes a database or a disk, never pays, and never opens Stable.

## Who It Is

A terminal uses whoever is signed in to `gh` and `railway`. The workflow uses its own key for GitHub and the secrets for Cloudflare that a release uses. For Railway it needs the secret `RAILWAY_API_TOKEN`. Without it the parts at Railway say they cannot be seen, and a change that touches one is refused. Cloudflare's key is only in the workflow, so a terminal that changes `app` starts the workflow and waits for it.

## Add a Part

Add one entry to `PARTS`, name its state in each of `STATES`, and give it a line in the choices of `running.yml`. An entry says what it is, what it needs, its states, how to read it and how to set it.
