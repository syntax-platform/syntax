<a id="top"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/assets/syntax-pixel-banner-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="public/assets/syntax-pixel-banner-light.png" />
    <img alt="Syntax, with Sema the semicolon" src="public/assets/syntax-pixel-banner-dark.png" width="100%" />
  </picture>
</p>

<h3 align="center">Lessons you do, not lessons you read.</h3>

---

Syntax is a learning platform where you see an idea, touch it, get it wrong, and the lesson tells you exactly why. Courses are made from ready-made interactive pieces, so a teacher, a student or a small AI can make one that looks and works like the best.

> [!NOTE]
> **This branch, `next`, is a rebuild from scratch.** The original app, the example of what to keep, stays at the tag `baseline-original` and on `main`. The live site at [syntax-platform.github.io/syntax](https://syntax-platform.github.io/syntax/) still runs the original from `main` until `next` is ready to replace it.

## What Is Here

| | |
| :--- | :--- |
| **The website** | Home, Library, Profile, Search, Settings, Extensions and Add, in [`src/site/`](src/site). One frame for desk and phone, with tabs at the bottom on a phone that switch instantly. |
| **Sema** | The pixel semicolon companion, drawn at sizes from 24 to 128 px, in [`src/site/sema/`](src/site/sema). Its eyes follow you, it reacts to touch and drag, and a test page at `#/dev/sema` shows every size. |
| **Shared parts** | Thick tabs, the notched card, buttons, menus, sheets, dialogs, course cards, lanes and empty or error messages, in [`src/site/ui/`](src/site/ui). Every part is on the UI kit page at `#/dev/ui`. |
| **Accounts** | Optional sign-in with Clerk and sync of progress across devices. Everything works without an account, saved on the device. |
| **Lessons and Create** | The lesson player in [`src/site/lesson/`](src/site/lesson), and Create in [`src/site/create/`](src/site/create), which helps you connect your own AI to write a course. |
| **Courses** | Syntax's eight courses for everyone, as `.syntax` files in [`courses/`](courses). |
| **The course core** | One shared idea of what a course is: the document, its checker, checked edits with exact undo, and a CLI, in [`packages/course/`](packages/course). |
| **The course server** | Keeps each signed-in person's courses with an ordered change log, in [`server/`](server). It runs on a private machine until there is a public host. |
| **Places for extensions** | Named places on the screens where extensions add or replace parts, in [`src/site/slots/`](src/site/slots). The extension system itself is being designed and is not built yet. |

## How the Work Is Run

Everything about the rebuild lives in [`plan/`](plan):

- [`VISION.md`](plan/VISION.md): what we are building and why.
- [`STATE.md`](plan/STATE.md): what is happening now.
- [`ROADMAP.md`](plan/ROADMAP.md): the milestones, each with a check and its evidence.
- [`PROCESS.md`](plan/PROCESS.md): how work is planned, reviewed and proved.
- [`DECISIONS.md`](plan/DECISIONS.md): every decision and the reason for it.

Agents working on this repository start at [`AGENTS.md`](AGENTS.md).

## Run It

```bash
git clone https://github.com/syntax-platform/syntax.git
cd syntax
git checkout next
npm install
npm run dev
```

The site opens at http://localhost:5189/. Add `?homePreview=forty-samples` to see Home and Profile full of sample progress.

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Starts the development server on port 5189. |
| `npm run build` | Checks types (`tsc -b`) and builds the site. It must pass with no errors before a pull request. |
| `npm test` | Runs the tests (Vitest). |
| `npm run preview` | Serves the built site locally. |

## Contributing

Changes go to `next` through small pull requests, each with screenshots at desk and phone sizes in light and dark. Read [`AGENTS.md`](AGENTS.md) first: it says what is never compromised on and the words we use.

## License

The repository has no licence yet, so nobody else may copy, change or share the code. The owner will choose one (see [`plan/ROADMAP.md`](plan/ROADMAP.md), "For the owner").

<p align="right"><a href="#top">Back to top</a></p>
