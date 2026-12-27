---
subject: code
topics: \bgit\b|github|version control
---

# Git

Start from the folder copies people already make: `essay-final-2`. Show the command and what git answers.

1. A Save You Can Name. What a commit is, against copying a folder.
2. Start Watching. Where commands are typed, that `$` is not typed, `cd` into the folder; then `git init`, `git status`. Trap: `init` saves nothing yet.
3. Choose, Then Save. Your name and email once (`git config --global`), or the first commit is refused; then `git add`, `git commit -m`. Trap: a change made after `add` is not in the commit.
4. All of It, but Not That. `git add .` for a whole folder, `.gitignore` for what stays out, and a message that says what changed.
5. Look Back. `git log`, `git diff`.
6. Put It Back. `git restore`, for a change you do not want.
7. Try Without Fear. A branch: `git switch -c`. Trap: thinking it copies the folder.
8. Bring It Home. `git merge`.
9. When Two Agree on Nothing. Read a conflict's markers and choose.
10. Keep It Elsewhere. A remote: `clone`, `push`, `pull`. Trap: `commit` is only on this computer.
