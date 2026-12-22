# How the review service runs

For a person. The plan behind it is [plan/archive/blueprints/review-service.md](../plan/archive/blueprints/review-service.md).

## Read this first: the trap

The review machine runs whatever `.review-service/review.mjs` is on `main`, from the first run that starts after a change to `main`: at most three minutes after the run going on at that moment ends. It runs it with the review account's sign-in to GitHub and with the machine's sign-in to the inference service.

So a change to this folder is a change to what runs on the owner's machine. `main` takes changes only by pull request once the CI check passes, so a change here is a merged pull request. Review a change here as you would review a change to a server.

## What it does

Three minutes after each run ends, it lists the open pull requests into `main`. For each one that is ready for review, comes from this repository and has a latest commit it has not reviewed, it:

1. Tests the reviewer (the probe, below).
2. Checks the pull request out in a folder of its own.
3. Has Claude Code read it against `REVIEW.md`, `AGENTS.md` and `plan/archive/PROCESS.md` as they are on `main`.
4. Posts what Claude Code wrote as a comment.

It never approves, merges or pushes. Claude Code is given three tools that read and none that write, nothing from the pull request is loaded as a setting or an instruction, and Claude Code keeps no copy of what it read.

Limits:

- **Two reviews of one pull request**, then it stops. A further review needs a new pull request, or someone with write access deletes one of the two review comments.
- **Three tries at one commit.** A review that fails leaves a short note and is tried again on the next run. After the third note it waits for a push.
- **Drafts are left alone** until they are marked ready.
- **Pull requests from forks are never reviewed by the service.** Review those by hand on the review machine before merging.

Two words are kept apart. **The reviewer** is Claude Code. **The review account** is the GitHub login that posts what the reviewer wrote. It is `diddletime`, which can comment and cannot push. The service posts as that account and trusts only that account's unedited comments. Nothing else should post as it.

## Where it runs

On one machine: the owner's always-on Linux machine, as a timer of the user's service manager. Its address is not written in this repository.

Install it on one machine only. Two machines cannot see each other, and each commit would get two reviews.

| What | Where on that machine |
|---|---|
| The checkout it runs from | `~/syntax-review/checkout` |
| Everything it creates while running | `~/syntax-review/work` (deleted at the start of every run) |
| The two units | `~/.config/systemd/user/syntax-review.service` and `syntax-review.timer` |
| Its log | the journal of `syntax-review.service` |
| What Claude Code leaves | one empty folder for each folder it was started in, under `~/.claude/projects`. No copy of a review |

It stores no secret. At the start of each run it asks `gh` for the review account's token and gives it only to its own `gh` calls. Claude Code never receives it.

## Is it running?

```
systemctl --user list-timers syntax-review.timer
journalctl --user -u syntax-review.service -n 30 -o cat
```

The first shows when it ran last and when it runs next. The second shows the last runs, one JSON object per line. A healthy run ends with `run.finished` and a count for each result. A run that could not work ends with `run.stopped` and the reason.

If a ready pull request has had no review and no failure note for an hour, look here.

Before you paste any of this into a pull request: the log and the unit file can hold the home folder and the inference address. Write the home folder as `~` and leave the address out.

## Install or update it

On the review machine, from a clone of this repository, with the newest `node` under `~/.nvm` first on the path: the live checks were run with it. The service will use that `node`, and `install.sh` makes a dry run with it before it changes anything but the checkout:

```
bash .review-service/install.sh <address>
```

`<address>` is the full address Claude Code must use for the inference service. It is an argument because the machine sets `ANTHROPIC_BASE_URL` for every program to an address nothing listens on.

If `install.sh` says `ANTHROPIC_AUTH_TOKEN` is not in the environment of the user's service manager: that manager takes its variables from `/etc/environment` and from files in `~/.config/environment.d/` (`man environment.d`). Today the name comes from `/etc/environment`. Make sure it is set in one of them, run `systemctl --user daemon-reload`, and run `install.sh` again. Never print the value.

A merged change to `review.mjs` reaches the machine by itself on the next run. A merged change to `install.sh` does not: run it again. To start clean, delete `~/syntax-review/checkout` and run it again.

## Run it by hand

Use the `node` the service uses, not the machine's default. In the commands below `<node>` is the program named in the `ExecStart` line of `systemctl --user cat syntax-review.service`.

To see what it would review, at any time, even while the timer is mid-review:

```
cd ~/syntax-review/checkout
<node> .review-service/review.mjs --dry-run
```

For a real run by hand, stop the timer first, and wait until no run is going on. Two runs at once can delete each other's checkout and post two reviews of one commit. Stopping the timer does not stop a run that has begun: `is-active` says `activating` while one runs. Anything else (`inactive`, or `failed` after a run that ended with exit status 1) means no run is going on.

```
systemctl --user stop syntax-review.timer
systemctl --user is-active syntax-review.service
cd ~/syntax-review/checkout
ANTHROPIC_BASE_URL=<address> <node> .review-service/review.mjs
systemctl --user start syntax-review.timer
```

It posts as the review account whoever is the active account in `gh`.

## Turn it off

```
systemctl --user disable --now syntax-review.timer
```

A review that is running finishes. To turn it back on, use `enable` in place of `disable`.

## Ask for another try

- **After three failure notes on one commit:** delete one of the three notes, or push.
- **After two reviews:** open a new pull request, or delete one of the two review comments. GitHub records who deleted a comment in the pull request's timeline.

## If every run stops

The log says `run.stopped` with a reason. Nothing more is posted or counted after the stop. Reviews and notes posted earlier in the same run stay.

| The reason begins | What it means | What to do |
|---|---|---|
| `` `gh` has no sign-in for diddletime on this machine `` | `gh` on this machine is not signed in as `diddletime`. What `gh` said follows in brackets: if it says the program was not found, `gh` is not on the service's path | `gh auth login`, as that account. Then `gh auth status` should list it. If `gh` was not found, run `install.sh` again with `gh` on the path |
| `` The token `gh` holds for diddletime belongs to `` | The sign-in is under the wrong name, which the reason gives | `gh auth logout --user diddletime`, then sign in again as that account |
| `Claude Code could not be started` | `claude` is not on the service's path | Run `install.sh` again, with `claude` on the path |
| `git fetch failed` | `git` could not fetch `main` from GitHub: the network, or GitHub's git service. It is never the change's fault, so no attempt is counted | Usually passes by itself. If it lasts, run `git fetch origin main` in `~/syntax-review/checkout` |
| `The review rules could not be read from main` | A file in `RULE_FILES` (in `review.mjs`) is not on `main`: it was renamed or removed. No pull request is reviewed against rules that are not there, and none has an attempt counted against it | Bring the file back, or change `RULE_FILES` to match, in a reviewed pull request |
| The probe failed: the reviewer gave no answer | The inference service is down, its address changed, or the machine's sign-in to it is missing. The rest of the line is what Claude Code said: "Not logged in" means the sign-in, "did not finish" means the address or the service | Check the inference service. If its address changed, run `install.sh` again with the new one |
| The probe failed: an instruction file was loaded, a hook ran, a tool server started, the reviewer read a file outside its folder, or the reviewer wrote a file | Claude Code no longer treats its flags as it did. The reviewer is not sealed, so no review is run | Turn the timer off. Find what changed in Claude Code, change `REVIEWER_FLAGS` through a reviewed pull request, and run the checks in section 7 of the blueprint |
| The probe failed: the reviewer could not read a file in its own folder | The reviewer answered but could not use its tools | Run the dry run, then one run by hand, and read what Claude Code printed |
| `gh pr comment failed` | One pull request cannot take a comment. The likely cause is a conversation that someone locked. Every pull request with a higher number waits behind it on every run, and the review of this one is made again on every run | Unlock the conversation, or close the pull request. If neither is the cause, run the failing command by hand |
| `gh ` and another command, then `failed` | GitHub could not be reached, or refused | Usually passes by itself. If it lasts, run the failing command by hand |
| `git worktree failed` | The start of the run could not tidy the checkout's list of folders | In `~/syntax-review/checkout`, run `git worktree prune` and read what it says |
| Anything else | Something the table does not name: for example a reply from `gh` that is not JSON, or a file the service cannot write in its work folder | Run the dry run, then one run by hand, and read the whole reason |

If the log shows nothing at all, the unit did not start. `systemctl --user status syntax-review.service` says why. The usual cause is that the fetch before the run failed, or took longer than its five minutes and was ended: the timer tries again in three minutes.
