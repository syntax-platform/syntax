---
subject: code
topics: \bgit\b|github|version control
---

# Git

Lesson 1 is the opening: what saving a version is, what this course will teach, then a commit against a copied folder. It is not a lesson named Saving a Version.

Git has no write-code. They read the command and what git answers, then put the commands in order or fill the missing one.

Start from the folder copies people already make: `essay-final-2`. Show the command and what git answers.

1. Saving a Version. What a commit is, against copying a folder.
2. Starting a Repository. Where commands are typed, that `$` is not typed, `cd` into the folder; then `git init`, `git status`. Common mistake: `init` saves nothing yet.
3. Making a Commit. Your name and email once (`git config --global`), or the first commit is refused; then `git add`, `git commit -m`. Common mistake: a change made after `add` is not in the commit.
4. Choosing Which Files to Save. `git add .` for a whole folder, `.gitignore` for what stays out, and a message that says what changed.
5. Viewing Your History. `git log`, `git diff`.
6. Undoing a Change. `git restore`, for a change you do not want.
7. Working on a Branch. A branch: `git switch -c`. Common mistake: thinking it copies the folder.
8. Merging a Branch. `git merge`.
9. Fixing a Merge Conflict. Read a conflict's markers and choose.
10. Sharing Code With a Remote. A remote: `clone`, `push`, `pull`. Common mistake: `commit` is only on this computer.
