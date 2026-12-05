# Automatic review

Every pull request into `next` is read by Claude Code and gets a review comment, with no one starting it by hand.

## How it works

A timer on the review machine runs `review-open-pull-requests.mjs` every three minutes. For each open pull request into `next` that has no review at its latest commit, the script:

1. Checks out the pull request's commit in a throwaway folder.
2. Gives Claude Code the diff and the rules in `REVIEW.md`, taken from `next`, never from the pull request. A change cannot weaken its own review.
3. Lets the model read files and nothing else. It cannot run commands or write.
4. Posts the model's review as a comment on the pull request, marked with the commit it covers.

A new push to the pull request is a new commit, so it is reviewed again.

## Where it runs

On the owner's always-on machine, as a user service, so it keeps working when no one is signed in and no session is open. It uses that machine's Claude Code sign-in and its GitHub sign-in. No secret is stored in this repository or in GitHub.

Install or update it on that machine with:

```
bash .review/install.sh
```

## Checking on it

```
systemctl --user list-timers syntax-review.timer     # when it last ran and runs next
journalctl --user -u syntax-review.service -n 50      # what it did, one line per event
systemctl --user start syntax-review.service          # run it now
```

Each log line is one event: `review.started`, `review.posted`, `review.skipped`, `review.failed` (with the reason, and it is tried again on the next run), or `review.busy`.

## Turning it off

```
systemctl --user disable --now syntax-review.timer
```

## Why not GitHub's runners

`.github/workflows/review.yml` does the same job on GitHub's runners, and stays as a second route. It needs the Claude app installed on the organisation and a token stored as a secret, which only the owner can set up. Until then it skips.
